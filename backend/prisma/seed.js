// prisma/seed.js
// Run automatically via `npx prisma db seed` or directly with `node prisma/seed.js`.
import "dotenv/config";
import bcrypt from "bcryptjs";
import prisma from "../config/db.js";

async function main() {
  console.log("Seeding platform settings and initial Super Admin...");

  // 1. Ensure singleton PlatformSettings row (id = 1) exists
  await prisma.platformSettings.upsert({
    where: { id: 1 },
    update: {}, // Do not overwrite existing Super Admin edits on re-seed
    create: {
      id: 1,
      platformFeePercent: 5.0, // 5% default platform cut
      minOrganizerPayoutKobo: 500000n, // ₦5,000 in kobo
      minAffiliatePayoutKobo: 200000n, // ₦2,000 in kobo
      escrowHoldHours: 24,
      verifiedPreEventCapPct: 70,
    },
  });

  // 2. Ensure initial Super Admin exists
  const adminEmail = (process.env.SUPER_ADMIN_EMAIL || "admin@naijatickets.ng")
    .toLowerCase()
    .trim();
  const adminPassword = process.env.SUPER_ADMIN_PASSWORD || "ChangeMe123!";
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      isActive: true,
    },
    create: {
      fullName: "Platform Super Admin",
      email: adminEmail,
      phone: "+2348000000000",
      passwordHash,
      roles: ["ATTENDEE", "SUPER_ADMIN"],
      isActive: true,
    },
  });

  console.log(`Seed complete. Super Admin email: ${adminEmail}`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
