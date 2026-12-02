import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { seedBusinessCategories } from './seed-categories';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const count = await seedBusinessCategories(prisma);
  process.stdout.write(`Seeded ${count} business categories.\n`);
}

main()
  .catch((error) => {
    console.error('Failed to seed SnapScan database:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
