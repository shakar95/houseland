import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db, profiles, staff } from '../server/db/index.js';
import {
  DEFAULT_SALES_POSITION,
  ensureSupabaseStaffAccount,
  usernameToEmail,
} from '../server/salesTeam.js';

export const INITIAL_SALES_TEAM = [
  {
    name: 'حاجی مەهدی',
    username: 'hajimahdi',
    password: 'Mahdi@2026',
    phoneNumber: '07701524612',
  },
  {
    name: 'کاروان',
    username: 'karwan',
    password: 'Karwan@2026',
    phoneNumber: '07701529512',
  },
  {
    name: 'هەوراز',
    username: 'hawraz',
    password: 'Hawraz@2026',
    phoneNumber: '07701528112',
  },
  {
    name: 'ڕاژان',
    username: 'razhan',
    password: 'Razhan@2026',
    phoneNumber: '07701534612',
  },
  {
    name: 'ڕەهێڵ',
    username: 'rahel',
    password: 'Rahel@2026',
    phoneNumber: '07701536312',
  },
  {
    name: 'حاجی بەرزان',
    username: 'hajibarzan',
    password: 'Barzan@2026',
    phoneNumber: '07701532193',
  },
] as const;

async function main() {
  // Deactivate placeholder seed-staff-1 if present
  await db
    .update(staff)
    .set({ active: false })
    .where(eq(staff.id, 'seed-staff-1'));

  for (const member of INITIAL_SALES_TEAM) {
    const email = usernameToEmail(member.username);

    const authUserId = await ensureSupabaseStaffAccount({
      email,
      password: member.password,
      fullName: member.name,
      username: member.username,
      photoUrl: null,
    });

    const [existingProfile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, email))
      .limit(1);

    let profileId: string;
    if (existingProfile) {
      await db
        .update(profiles)
        .set({
          fullName: member.name,
          role: 'STAFF',
          googleAuthId: authUserId,
        })
        .where(eq(profiles.id, existingProfile.id));
      profileId = existingProfile.id;
    } else {
      const [created] = await db
        .insert(profiles)
        .values({
          email,
          fullName: member.name,
          role: 'STAFF',
          googleAuthId: authUserId,
        })
        .returning();
      profileId = created.id;
    }

    const [existingStaff] = await db
      .select()
      .from(staff)
      .where(eq(staff.profileId, profileId))
      .limit(1);

    if (existingStaff) {
      await db
        .update(staff)
        .set({
          name: member.name,
          phoneNumber: member.phoneNumber,
          position: DEFAULT_SALES_POSITION,
          active: true,
        })
        .where(eq(staff.id, existingStaff.id));
      console.log(`Updated: ${member.name} (@${member.username}) — ${member.phoneNumber}`);
    } else {
      await db.insert(staff).values({
        profileId,
        name: member.name,
        phoneNumber: member.phoneNumber,
        photoUrl: null,
        position: DEFAULT_SALES_POSITION,
        bio: null,
        active: true,
      });
      console.log(`Created: ${member.name} (@${member.username}) — ${member.phoneNumber}`);
    }
  }

  console.log('\nSales team seed completed successfully.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to seed sales team:', err);
  process.exit(1);
});
