import bcrypt from 'bcryptjs';
import { hashPassword } from 'better-auth/crypto';
import { prisma } from './lib/prisma.js';
import { seedCampusModulesIfEmpty } from './seedCampusModules.js';

async function syncAdminCredentials() {
  const targetEmail = 'rudrahalpati@gmail.com';
  const targetPass = 'rudra123';
  const legacyHash = await bcrypt.hash(targetPass, 10);
  const betterHash = await hashPassword(targetPass);

  // Check if rudrahalpati@gmail.com already exists
  let adminUser = await prisma.user.findUnique({ where: { email: targetEmail } });

  if (!adminUser) {
    // Migrate principal@campuspay.edu -> rudrahalpati@gmail.com if it exists
    const oldPrincipal = await prisma.user.findUnique({ where: { email: 'principal@campuspay.edu' } });
    if (oldPrincipal) {
      adminUser = await prisma.user.update({
        where: { id: oldPrincipal.id },
        data: {
          email: targetEmail,
          name: 'Rudra Halpati (Principal & Admin)',
          passwordHash: legacyHash,
          role: 'PRINCIPAL',
        },
      });
    } else {
      adminUser = await prisma.user.create({
        data: {
          email: targetEmail,
          emailVerified: true,
          name: 'Rudra Halpati (Principal & Admin)',
          passwordHash: legacyHash,
          role: 'PRINCIPAL',
        },
      });
    }
  } else {
    adminUser = await prisma.user.update({
      where: { id: adminUser.id },
      data: {
        passwordHash: legacyHash,
        role: 'PRINCIPAL',
      },
    });
  }

  // Sync Better Auth credential account password & invalidate stale sessions
  await prisma.account.updateMany({
    where: { userId: adminUser.id, providerId: 'credential' },
    data: { password: betterHash },
  });

  // Also update legacy admin@feeflow.edu passwordHash if present
  await prisma.user.updateMany({
    where: { email: 'admin@feeflow.edu' },
    data: { passwordHash: legacyHash },
  });

  console.log(`✅ Admin credentials synced: ${targetEmail} / ${targetPass}`);
}

async function run() {
  try {
    const courseCount = await prisma.course.count();
    if (courseCount === 0) {
      console.log('🌱 Empty database detected — running initial CampusPay seed...');
      await import('./seed.js');
    } else {
      console.log(`✅ Database already seeded (${courseCount} courses present). Skipping seed.`);
    }
    await syncAdminCredentials();
    await seedCampusModulesIfEmpty();
  } catch (err) {
    console.error('❌ seedIfEmpty check error:', err);
  } finally {
    await prisma.$disconnect();
  }
}

run();
