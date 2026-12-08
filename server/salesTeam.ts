import { eq, and, ne, asc, sql } from 'drizzle-orm';
import { db, profiles, staff } from './db/index.js';
import { createSupabaseAdmin } from './supabaseAdmin.js';

export const SALES_EMAIL_DOMAIN = 'houseland.iq';
export const DEFAULT_SALES_POSITION = 'تیمی فرۆشتن';

export const POSITION_ROLE_MAP: Record<string, 'STAFF' | 'ADMIN'> = {
  'تیمی فرۆشتن': 'STAFF',
  'ئەدمین': 'ADMIN',
  'سوپەر ئەدمین': 'ADMIN',
};

export function resolveRoleForPosition(position?: string | null): 'STAFF' | 'ADMIN' {
  const key = position?.trim() || DEFAULT_SALES_POSITION;
  return POSITION_ROLE_MAP[key] ?? 'STAFF';
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '').replace(/\s+/g, '');
}

export function isValidUsername(raw: string): boolean {
  const clean = normalizeUsername(raw);
  if (!clean) return false;
  if (clean.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
  }
  return /^[a-z0-9._-]{2,40}$/.test(clean);
}

export function usernameToEmail(raw: string): string {
  const clean = normalizeUsername(raw);
  return clean.includes('@') ? clean : `${clean}@${SALES_EMAIL_DOMAIN}`;
}

export function emailToUsername(email?: string | null): string {
  if (!email) return '';
  const lower = email.trim().toLowerCase();
  const suffix = `@${SALES_EMAIL_DOMAIN}`;
  return lower.endsWith(suffix) ? lower.slice(0, -suffix.length) : lower;
}

export interface SalesMemberResponse {
  id: string;
  profileId: string | null;
  name: string;
  photoUrl: string | null;
  position: string;
  phoneNumber: string;
  bio: string | null;
  active: boolean;
  showOnProperties: boolean;
  username: string;
  email: string | null;
  role: string | null;
  hasAccount: boolean;
}

export function formatSalesMember(
  staffRow: typeof staff.$inferSelect,
  profileRow?: typeof profiles.$inferSelect | null,
): SalesMemberResponse {
  const email = profileRow?.email ?? null;
  return {
    id: staffRow.id,
    profileId: staffRow.profileId ?? null,
    name: staffRow.name,
    photoUrl: staffRow.photoUrl ?? null,
    position: staffRow.position,
    phoneNumber: staffRow.phoneNumber,
    bio: staffRow.bio ?? null,
    active: staffRow.active,
    showOnProperties: staffRow.showOnProperties,
    username: emailToUsername(email),
    email,
    role: profileRow?.role ?? null,
    hasAccount: Boolean(profileRow?.googleAuthId),
  };
}

async function findSupabaseUserByEmail(email: string) {
  const admin = createSupabaseAdmin();
  const target = email.trim().toLowerCase();
  let page = 1;
  while (page <= 10) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`Auth lookup failed: ${error.message}`);
    const found = data.users.find((u) => u.email?.toLowerCase() === target);
    if (found) return found;
    if (data.users.length < 200) break;
    page += 1;
  }
  return null;
}

export async function ensureSupabaseStaffAccount(opts: {
  email: string;
  password: string;
  fullName: string;
  username: string;
  photoUrl?: string | null;
}): Promise<string> {
  const admin = createSupabaseAdmin();
  const metadata = {
    full_name: opts.fullName,
    username: opts.username,
    ...(opts.photoUrl ? { avatar_url: opts.photoUrl } : {}),
  };

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: opts.email,
    password: opts.password,
    email_confirm: true,
    user_metadata: metadata,
  });

  if (!createErr && created.user) {
    return created.user.id;
  }

  const msg = createErr?.message.toLowerCase() || '';
  if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
    const existing = await findSupabaseUserByEmail(opts.email);
    if (!existing) {
      throw new Error(`Could not resolve existing auth user for ${opts.email}`);
    }
    const { error: updErr } = await admin.auth.admin.updateUserById(existing.id, {
      password: opts.password,
      email_confirm: true,
      ban_duration: 'none',
      user_metadata: metadata,
    });
    if (updErr) throw new Error(updErr.message);
    return existing.id;
  }

  throw new Error(createErr?.message || 'Failed to create auth account');
}

export async function listSalesTeamMembers(): Promise<SalesMemberResponse[]> {
  const rows = await db
    .select({
      staff,
      profile: profiles,
    })
    .from(staff)
    .leftJoin(profiles, eq(staff.profileId, profiles.id))
    .where(eq(staff.active, true))
    .orderBy(asc(staff.sortOrder), asc(staff.id));

  return rows.map((r) => formatSalesMember(r.staff, r.profile));
}

export async function reorderSalesTeamMembers(orderedIds: string[]): Promise<void> {
  const cleanIds = orderedIds.filter((id) => typeof id === 'string' && id.trim().length > 0);
  if (cleanIds.length === 0) return;

  await db.transaction(async (tx) => {
    for (let i = 0; i < cleanIds.length; i += 1) {
      await tx
        .update(staff)
        .set({ sortOrder: i })
        .where(eq(staff.id, cleanIds[i]));
    }
  });
}

export async function createSalesTeamMember(input: {
  name: string;
  username: string;
  password: string;
  phoneNumber: string;
  photoUrl?: string | null;
  position?: string | null;
  bio?: string | null;
  showOnProperties?: boolean;
}): Promise<SalesMemberResponse> {
  const name = input.name?.trim();
  const phoneNumber = input.phoneNumber?.trim();
  const rawUsername = input.username?.trim();
  const password = input.password ?? '';
  const photoUrl = input.photoUrl?.trim() || null;
  const position = input.position?.trim() || DEFAULT_SALES_POSITION;
  const bio = input.bio?.trim() || null;
  const showOnProperties = input.showOnProperties !== undefined ? Boolean(input.showOnProperties) : true;

  if (!name) {
    throw Object.assign(new Error('ناوی تەواو پێویستە'), { statusCode: 400 });
  }
  if (!phoneNumber) {
    throw Object.assign(new Error('ژمارە تەلەفۆن پێویستە'), { statusCode: 400 });
  }
  if (!rawUsername || !isValidUsername(rawUsername)) {
    throw Object.assign(
      new Error('یوسەرنەیم نادروستە (تەنها پیتی ئینگلیزی، ژمارە، خاڵ یان _ بەکاربهێنە)'),
      { statusCode: 400 },
    );
  }
  if (password.length < 6) {
    throw Object.assign(new Error('پاسوۆرد دەبێت لانیکەم ٦ پیت یان ژمارە بێت'), { statusCode: 400 });
  }

  const email = usernameToEmail(rawUsername);
  const username = emailToUsername(email);

  const [existingProfile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);

  if (existingProfile) {
    if (existingProfile.role === 'ADMIN') {
      throw Object.assign(new Error('ئەم یوسەرنەیمە هی ئەدمینە و ناتوانرێت بەکاربهێنرێت'), {
        statusCode: 409,
      });
    }
    const [existingStaff] = await db
      .select()
      .from(staff)
      .where(eq(staff.profileId, existingProfile.id))
      .limit(1);
    if (existingStaff && existingStaff.active) {
      throw Object.assign(new Error('ئەم یوسەرنەیمە پێشتر بۆ ئەندامێکی تر بەکارهاتووە'), {
        statusCode: 409,
      });
    }
  }

  const authUserId = await ensureSupabaseStaffAccount({
    email,
    password,
    fullName: name,
    username,
    photoUrl,
  });

  const targetRole = resolveRoleForPosition(position);

  let profileRow: typeof profiles.$inferSelect;
  if (existingProfile) {
    const [updatedProfile] = await db
      .update(profiles)
      .set({
        fullName: name,
        role: targetRole,
        googleAuthId: authUserId,
      })
      .where(eq(profiles.id, existingProfile.id))
      .returning();
    profileRow = updatedProfile;
  } else {
    const [createdProfile] = await db
      .insert(profiles)
      .values({
        email,
        fullName: name,
        role: targetRole,
        googleAuthId: authUserId,
      })
      .returning();
    profileRow = createdProfile;
  }

  const [existingStaffRow] = await db
    .select()
    .from(staff)
    .where(eq(staff.profileId, profileRow.id))
    .limit(1);

  let staffRow: typeof staff.$inferSelect;
  if (existingStaffRow) {
    const [reactivated] = await db
      .update(staff)
      .set({
        name,
        phoneNumber,
        photoUrl,
        position,
        bio,
        active: true,
        showOnProperties,
      })
      .where(eq(staff.id, existingStaffRow.id))
      .returning();
    staffRow = reactivated;
  } else {
    const [{ maxOrder }] = await db
      .select({ maxOrder: sql<number>`coalesce(max(${staff.sortOrder}), -1)::int` })
      .from(staff);
    const [createdStaff] = await db
      .insert(staff)
      .values({
        profileId: profileRow.id,
        name,
        phoneNumber,
        photoUrl,
        position,
        bio,
        active: true,
        showOnProperties,
        sortOrder: Number(maxOrder ?? -1) + 1,
      })
      .returning();
    staffRow = createdStaff;
  }

  return formatSalesMember(staffRow, profileRow);
}

export async function updateSalesTeamMember(
  id: string,
  input: {
    name?: string;
    username?: string;
    password?: string;
    phoneNumber?: string;
    photoUrl?: string | null;
    position?: string;
    bio?: string | null;
    showOnProperties?: boolean;
  },
): Promise<SalesMemberResponse> {
  const [existingStaff] = await db.select().from(staff).where(eq(staff.id, id)).limit(1);
  if (!existingStaff) {
    throw Object.assign(new Error('ئەندام نەدۆزرایەوە'), { statusCode: 404 });
  }

  const name = input.name !== undefined ? input.name.trim() : existingStaff.name;
  const phoneNumber =
    input.phoneNumber !== undefined ? input.phoneNumber.trim() : existingStaff.phoneNumber;
  const photoUrl =
    input.photoUrl !== undefined ? (input.photoUrl?.trim() || null) : existingStaff.photoUrl;
  const position =
    input.position !== undefined
      ? input.position.trim() || DEFAULT_SALES_POSITION
      : existingStaff.position;
  const bio = input.bio !== undefined ? (input.bio?.trim() || null) : existingStaff.bio;
  const showOnProperties =
    input.showOnProperties !== undefined
      ? Boolean(input.showOnProperties)
      : existingStaff.showOnProperties;

  if (!name) {
    throw Object.assign(new Error('ناوی تەواو پێویستە'), { statusCode: 400 });
  }
  if (!phoneNumber) {
    throw Object.assign(new Error('ژمارە تەلەفۆن پێویستە'), { statusCode: 400 });
  }

  const newPassword = input.password?.trim() ? input.password : undefined;
  if (newPassword !== undefined && newPassword.length < 6) {
    throw Object.assign(new Error('پاسوۆرد دەبێت لانیکەم ٦ پیت یان ژمارە بێت'), { statusCode: 400 });
  }

  let profileRow: typeof profiles.$inferSelect | null = null;
  if (existingStaff.profileId) {
    const [p] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, existingStaff.profileId))
      .limit(1);
    profileRow = p ?? null;
  }

  let nextProfileId = existingStaff.profileId;

  if (profileRow) {
    let targetEmail = profileRow.email;
    if (input.username !== undefined && input.username.trim()) {
      if (!isValidUsername(input.username)) {
        throw Object.assign(
          new Error('یوسەرنەیم نادروستە (تەنها پیتی ئینگلیزی، ژمارە، خاڵ یان _ بەکاربهێنە)'),
          { statusCode: 400 },
        );
      }
      targetEmail = usernameToEmail(input.username);
      if (targetEmail !== profileRow.email) {
        const [conflict] = await db
          .select({ id: profiles.id })
          .from(profiles)
          .where(and(eq(profiles.email, targetEmail), ne(profiles.id, profileRow.id)))
          .limit(1);
        if (conflict) {
          throw Object.assign(new Error('ئەم یوسەرنەیمە پێشتر بەکارهاتووە'), { statusCode: 409 });
        }
      }
    }

    const admin = createSupabaseAdmin();
    let authUserId = profileRow.googleAuthId;
    if (!authUserId) {
      const existingAuth = await findSupabaseUserByEmail(profileRow.email);
      authUserId = existingAuth?.id ?? null;
    }

    const nextUsername = emailToUsername(targetEmail);
    const metadata = {
      full_name: name,
      username: nextUsername,
      avatar_url: photoUrl ?? null,
    };

    if (authUserId) {
      const authPatch: Record<string, unknown> = {
        user_metadata: metadata,
        email_confirm: true,
        ban_duration: 'none',
      };
      if (targetEmail !== profileRow.email) {
        authPatch.email = targetEmail;
      }
      if (newPassword) {
        authPatch.password = newPassword;
      }
      const { error: updErr } = await admin.auth.admin.updateUserById(authUserId, authPatch);
      if (updErr) throw new Error(updErr.message);
    } else if (newPassword) {
      authUserId = await ensureSupabaseStaffAccount({
        email: targetEmail,
        password: newPassword,
        fullName: name,
        username: nextUsername,
        photoUrl,
      });
    }

    const nextRole =
      input.position !== undefined
        ? resolveRoleForPosition(position)
        : profileRow.role;

    const [updatedProfile] = await db
      .update(profiles)
      .set({
        email: targetEmail,
        fullName: name,
        role: nextRole,
        ...(authUserId ? { googleAuthId: authUserId } : {}),
      })
      .where(eq(profiles.id, profileRow.id))
      .returning();
    profileRow = updatedProfile;
  } else if (input.username?.trim() && newPassword) {
    if (!isValidUsername(input.username)) {
      throw Object.assign(
        new Error('یوسەرنەیم نادروستە (تەنها پیتی ئینگلیزی، ژمارە، خاڵ یان _ بەکاربهێنە)'),
        { statusCode: 400 },
      );
    }
    const email = usernameToEmail(input.username);
    const username = emailToUsername(email);
    const [conflict] = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
    if (conflict) {
      throw Object.assign(new Error('ئەم یوسەرنەیمە پێشتر بەکارهاتووە'), { statusCode: 409 });
    }
    const authUserId = await ensureSupabaseStaffAccount({
      email,
      password: newPassword,
      fullName: name,
      username,
      photoUrl,
    });
    const [createdProfile] = await db
      .insert(profiles)
      .values({
        email,
        fullName: name,
        role: resolveRoleForPosition(position),
        googleAuthId: authUserId,
      })
      .returning();
    profileRow = createdProfile;
    nextProfileId = createdProfile.id;
  }

  const [updatedStaff] = await db
    .update(staff)
    .set({
      profileId: nextProfileId,
      name,
      phoneNumber,
      photoUrl,
      position,
      bio,
      showOnProperties,
    })
    .where(eq(staff.id, id))
    .returning();

  return formatSalesMember(updatedStaff, profileRow);
}

export async function updateSalesTeamPassword(id: string, password: string): Promise<void> {
  if (!password || password.length < 6) {
    throw Object.assign(new Error('پاسوۆرد دەبێت لانیکەم ٦ پیت یان ژمارە بێت'), { statusCode: 400 });
  }

  const [member] = await db.select().from(staff).where(eq(staff.id, id)).limit(1);
  if (!member) {
    throw Object.assign(new Error('ئەندام نەدۆزرایەوە'), { statusCode: 404 });
  }
  if (!member.profileId) {
    throw Object.assign(new Error('ئەم ئەندامە هەژماری چوونەژوورەوەی نییە'), { statusCode: 400 });
  }

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, member.profileId))
    .limit(1);
  if (!profile) {
    throw Object.assign(new Error('پرۆفایلی ئەندام نەدۆزرایەوە'), { statusCode: 404 });
  }

  const admin = createSupabaseAdmin();
  let authUserId = profile.googleAuthId;
  if (!authUserId) {
    const existingAuth = await findSupabaseUserByEmail(profile.email);
    authUserId = existingAuth?.id ?? null;
  }

  if (authUserId) {
    const { error } = await admin.auth.admin.updateUserById(authUserId, {
      password,
      email_confirm: true,
      ban_duration: 'none',
    });
    if (error) throw new Error(error.message);
    if (!profile.googleAuthId) {
      await db
        .update(profiles)
        .set({ googleAuthId: authUserId })
        .where(eq(profiles.id, profile.id));
    }
  } else {
    const createdId = await ensureSupabaseStaffAccount({
      email: profile.email,
      password,
      fullName: member.name,
      username: emailToUsername(profile.email),
      photoUrl: member.photoUrl,
    });
    await db
      .update(profiles)
      .set({ googleAuthId: createdId })
      .where(eq(profiles.id, profile.id));
  }
}

export async function deactivateSalesTeamMember(id: string): Promise<void> {
  const [member] = await db.select().from(staff).where(eq(staff.id, id)).limit(1);
  if (!member) return;

  await db.update(staff).set({ active: false }).where(eq(staff.id, id));

  if (member.profileId) {
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, member.profileId))
      .limit(1);

    if (profile && profile.role !== 'ADMIN') {
      await db
        .update(profiles)
        .set({ role: 'CLIENT' })
        .where(eq(profiles.id, profile.id));

      if (profile.googleAuthId) {
        try {
          const admin = createSupabaseAdmin();
          await admin.auth.admin.updateUserById(profile.googleAuthId, {
            ban_duration: '876000h',
          });
        } catch (err) {
          console.warn('[SalesTeam] Could not ban deactivated user:', err);
        }
      }
    }
  }
}
