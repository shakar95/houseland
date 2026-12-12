import { db, profiles, type UserRole } from './db/index.js';
import { createSupabaseAdmin } from './supabaseAdmin.js';

const TEST_USERS: ReadonlyArray<{
  email: string;
  password: string;
  role: UserRole;
  fullName: string;
}> = [
  {
    email: 'admin@houseland.iq',
    password: 'HouselandAdmin2026!',
    role: 'ADMIN',
    fullName: 'بەڕێوەبەری هاوسلاند',
  },
  {
    email: 'client@houseland.iq',
    password: 'HouselandClient2026!',
    role: 'CLIENT',
    fullName: 'بەکارهێنەری تاقیکردنەوە',
  },
];

export async function ensureTestUsers() {
  const admin = createSupabaseAdmin();
  const results: { email: string; status: string }[] = [];

  for (const u of TEST_USERS) {
    let authUserId: string | undefined;

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: u.email,
      password: u.password,
      email_confirm: true,
      user_metadata: { full_name: u.fullName },
    });

    if (createErr) {
      const msg = createErr.message.toLowerCase();
      if (msg.includes('already') || msg.includes('registered')) {
        const { data: list, error: listErr } = await admin.auth.admin.listUsers({
          page: 1,
          perPage: 1000,
        });
        if (listErr) throw new Error(`User lookup failed: ${listErr.message}`);

        const found = list.users.find((x) => x.email?.toLowerCase() === u.email.toLowerCase());
        if (!found) throw new Error(`Could not resolve user: ${u.email}`);

        authUserId = found.id;
        await admin.auth.admin.updateUserById(found.id, {
          password: u.password,
          email_confirm: true,
        });
        results.push({ email: u.email, status: 'password_reset' });
      } else {
        throw new Error(`${u.email}: ${createErr.message}`);
      }
    } else {
      authUserId = created.user.id;
      results.push({ email: u.email, status: 'created' });
    }

    await db
      .insert(profiles)
      .values({
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        googleAuthId: authUserId ?? null,
      })
      .onConflictDoUpdate({
        target: profiles.email,
        set: {
          role: u.role,
          fullName: u.fullName,
          googleAuthId: authUserId ?? null,
        },
      });
  }

  return results;
}
