import { prisma } from './lib/prisma.js';

async function run() {
  try {
    const courseCount = await prisma.course.count();
    if (courseCount === 0) {
      console.log('🌱 Empty database detected — running initial CampusPay seed...');
      await import('./seed.js');
    } else {
      console.log(`✅ Database already seeded (${courseCount} courses present). Skipping seed.`);
    }
  } catch (err) {
    console.error('❌ seedIfEmpty check error:', err);
  } finally {
    await prisma.$disconnect();
  }
}

run();
