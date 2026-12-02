import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma, disconnectDatabase } from '../src/core/database/prisma';
import { hashPassword } from '../src/core/security/password';
import { cleanDemoSeed, runDemoSeed } from '../prisma/demo-seed-data';
import { resetTestDatabase } from './test-db';

describe('Phase 04: Idempotent Demo Seeding & Safety Guards', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('seeds Brew & Bite Cafe and Urban Glow Salon idempotently and cleans up safely', async () => {
    const adminPasswordHash = await hashPassword('AdminSeedPass#2026');
    await prisma.user.create({
      data: {
        fullName: 'Seed Super Admin',
        email: 'seed-admin@snapscan.test',
        passwordHash: adminPasswordHash,
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
      },
    });

    const first = await runDemoSeed(prisma);
    expect(first.businessesSeeded).toBe(2);
    expect(first.categoriesSeeded).toBe(9);
    expect(first.itemsSeeded).toBe(48);
    expect(first.variantsSeeded).toBe(7);
    expect(first.socialLinksSeeded).toBe(6);

    // Second run must be completely idempotent without duplicating records
    const second = await runDemoSeed(prisma);
    expect(second.businessesSeeded).toBe(2);
    expect(await prisma.business.count()).toBe(2);
    expect(await prisma.menuCategory.count()).toBe(9);
    expect(await prisma.menuItem.count()).toBe(48);
    expect(await prisma.menuItemVariant.count()).toBe(7);
    expect(await prisma.socialLink.count()).toBe(6);

    // Clean requires explicit confirm=true
    await expect(cleanDemoSeed(prisma, false)).rejects.toThrow(/--confirm/i);

    // Clean removes demo data cleanly while leaving Super Admin intact
    await cleanDemoSeed(prisma, true);
    expect(await prisma.business.count()).toBe(0);
    expect(await prisma.menuItem.count()).toBe(0);
    expect(await prisma.user.count({ where: { role: 'SUPER_ADMIN' } })).toBe(1);
  }, 30_000);

  it('refuses to run demo seed in NODE_ENV=production', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(runDemoSeed(prisma)).rejects.toThrow(/production/i);
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });
});
