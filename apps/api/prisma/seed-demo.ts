import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { cleanDemoSeed, runDemoSeed } from './demo-seed-data';

const prisma = new PrismaClient();

async function main() {
  const args = new Set(process.argv.slice(2));
  const isClean = args.has('--clean');
  const isConfirmed = args.has('--confirm');

  if (isClean) {
    await cleanDemoSeed(prisma, isConfirmed);
    process.stdout.write(
      'Removed demo businesses, menus, media assets, and demo owner accounts.\n',
    );
    return;
  }

  const summary = await runDemoSeed(prisma);
  process.stdout.write(
    `Demo seed completed: ${summary.businessesSeeded} businesses, ${summary.categoriesSeeded} categories, ${summary.itemsSeeded} items/services, ${summary.variantsSeeded} variants, ${summary.socialLinksSeeded} social links.\n`,
  );

  for (const cred of summary.generatedCredentials) {
    if (cred.temporaryPassword) {
      process.stdout.write(
        `Demo Owner [${cred.businessSlug}]: email=${cred.email} temporaryPassword=${cred.temporaryPassword} (${cred.note})\n`,
      );
    } else {
      process.stdout.write(
        `Demo Owner [${cred.businessSlug}]: email=${cred.email} (${cred.note})\n`,
      );
    }
  }
}

main()
  .catch((error) => {
    process.stderr.write(
      `Demo seed failed: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
