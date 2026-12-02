import { rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { disconnectDatabase, prisma } from '../src/core/database/prisma';
import {
  buildStandardWeekHours,
  createAndLoginSuperAdmin,
  loginWithCredentials,
} from './helpers/test-auth';
import { resetTestDatabase } from './test-db';

async function createSampleImageBuffer(): Promise<Buffer> {
  return sharp({
    create: {
      width: 120,
      height: 120,
      channels: 4,
      background: { r: 15, g: 118, b: 110, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
}

describe('Phase 04: Menu, Variants, Social Links, Settings, Media & Tenant Isolation', () => {
  const uploadRoot = path.resolve(process.cwd(), './uploads-test');

  beforeEach(async () => {
    await rm(uploadRoot, { recursive: true, force: true });
    await resetTestDatabase();
  });

  afterAll(async () => {
    await rm(uploadRoot, { recursive: true, force: true });
    await resetTestDatabase();
    await disconnectDatabase();
  });

  async function onboardBusiness(
    app: ReturnType<typeof createApp>,
    admin: Awaited<ReturnType<typeof createAndLoginSuperAdmin>>,
    opts: {
      name: string;
      slug: string;
      ownerEmail: string;
      ownerName: string;
    },
  ) {
    const categoriesRes = await request(app)
      .get('/api/v1/admin/business-categories')
      .set('Cookie', admin.cookieHeader);
    const cafeCategory = categoriesRes.body.data.categories.find(
      (c: { slug: string }) => c.slug === 'cafe',
    );

    const res = await request(app)
      .post('/api/v1/admin/businesses')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: opts.name,
        slug: opts.slug,
        categoryId: cafeCategory.id,
        address: {
          addressLine1: '101 Roast Street',
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
          postalCode: '560001',
        },
        hours: buildStandardWeekHours(),
        branding: {
          primaryColor: '#0F766E',
          secondaryColor: '#141413',
          accentColor: '#D97706',
          appearanceMode: 'LIGHT',
        },
        owner: {
          mode: 'create',
          fullName: opts.ownerName,
          email: opts.ownerEmail,
        },
      });

    expect(res.status).toBe(201);
    const businessId = res.body.data.business.id as string;
    const ownerUserId = res.body.data.business.members[0].userId as string;
    const tempPassword = res.body.data.generatedTemporaryPassword as string;

    // Publish business so public menu tests can inspect it
    const pubRes = await request(app)
      .patch(`/api/v1/admin/businesses/${businessId}/publication`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ publicationStatus: 'PUBLISHED' });
    expect(pubRes.status).toBe(200);

    return { businessId, ownerUserId, tempPassword };
  }

  it('supports menu category CRUD, reordering, safe move-and-archive, and item CRUD with variants & duplication', async () => {
    const app = createApp({ disableRateLimit: true });
    const admin = await createAndLoginSuperAdmin(app);
    const { businessId } = await onboardBusiness(app, admin, {
      name: 'Amber Roasters',
      slug: 'amber-roasters',
      ownerEmail: 'amber@snapscan.test',
      ownerName: 'Amber Owner',
    });

    // Create two categories
    const cat1Res = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/categories`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ name: 'Cold Coffees', description: 'Chilled brews' });
    expect(cat1Res.status).toBe(201);
    const cat1Id = cat1Res.body.data.category.id as string;

    const cat2Res = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/categories`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ name: 'Artisan Bakery' });
    expect(cat2Res.status).toBe(201);
    const cat2Id = cat2Res.body.data.category.id as string;

    // Duplicate slug inside same business must reject
    const dupSlugRes = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/categories`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ name: 'Cold Coffees Copy', slug: 'cold-coffees' });
    expect(dupSlugRes.status).toBe(409);

    // Reorder categories
    const reorderCatRes = await request(app)
      .patch(`/api/v1/admin/businesses/${businessId}/menu/categories/reorder`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ orderedIds: [cat2Id, cat1Id] });
    expect(reorderCatRes.status).toBe(200);
    expect(reorderCatRes.body.data.categories[0].id).toBe(cat2Id);

    // Upload MENU_ITEM_IMAGE -> WebP conversion + delete protection while referenced
    const pngBuffer = await createSampleImageBuffer();
    const uploadRes = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .field('purpose', 'MENU_ITEM_IMAGE')
      .field('businessId', businessId)
      .attach('file', pngBuffer, 'cold-coffee.png');
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.asset.mimeType).toBe('image/webp');
    const imageAssetId = uploadRes.body.data.asset.id as string;

    // Create VARIANT_BASED item -> basePrice derives from lowest active variant
    const itemRes = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/items`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        categoryId: cat1Id,
        name: 'Classic Cold Coffee',
        basePrice: '999.00',
        imageAssetId,
        dietaryType: 'VEG',
        pricingType: 'VARIANT_BASED',
        availabilityStatus: 'AVAILABLE',
        isFeatured: true,
        isActive: true,
        variants: [
          {
            name: 'Regular (250ml)',
            price: '160.00',
            availabilityStatus: 'AVAILABLE',
            isActive: true,
          },
          {
            name: 'Large (400ml)',
            price: '210.00',
            availabilityStatus: 'AVAILABLE',
            isActive: true,
          },
        ],
      });
    expect(itemRes.status).toBe(201);
    expect(itemRes.body.data.item.basePrice).toBe('160.00');
    expect(itemRes.body.data.item.variants).toHaveLength(2);
    const itemId = itemRes.body.data.item.id as string;
    const variant1Id = itemRes.body.data.item.variants[0].id as string;
    const variant2Id = itemRes.body.data.item.variants[1].id as string;

    // Deleting referenced media must be rejected
    const delMediaRes = await request(app)
      .delete(`/api/v1/admin/media/${imageAssetId}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(delMediaRes.status).toBe(409);

    // Duplicate item -> creates independent copy with shared asset and variants
    const dupItemRes = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/items/${itemId}/duplicate`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(dupItemRes.status).toBe(201);
    expect(dupItemRes.body.data.item.name).toContain('(Copy)');
    expect(dupItemRes.body.data.item.variants).toHaveLength(2);

    // Removing one variant succeeds; removing the last active variant on an active item blocks
    const delVar1 = await request(app)
      .delete(`/api/v1/admin/businesses/${businessId}/menu/items/${itemId}/variants/${variant1Id}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(delVar1.status).toBe(200);

    const delVarLast = await request(app)
      .delete(`/api/v1/admin/businesses/${businessId}/menu/items/${itemId}/variants/${variant2Id}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(delVarLast.status).toBe(409);

    // Archiving cat1 without moveItemsToCategoryId must fail when items exist
    const failArchiveCat = await request(app)
      .delete(`/api/v1/admin/businesses/${businessId}/menu/categories/${cat1Id}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(failArchiveCat.status).toBe(409);

    // Archiving cat1 WITH moveItemsToCategoryId moves items cleanly to cat2
    const moveArchiveCat = await request(app)
      .delete(
        `/api/v1/admin/businesses/${businessId}/menu/categories/${cat1Id}?moveItemsToCategoryId=${cat2Id}`,
      )
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(moveArchiveCat.status).toBe(200);

    const checkMoved = await request(app)
      .get(`/api/v1/admin/businesses/${businessId}/menu/items/${itemId}`)
      .set('Cookie', admin.cookieHeader);
    expect(checkMoved.body.data.item.categoryId).toBe(cat2Id);
  });

  it('performs atomic bulk updates, rejects negative prices, and enforces safe social links + public menu visibility', async () => {
    const app = createApp({ disableRateLimit: true });
    const admin = await createAndLoginSuperAdmin(app);
    const { businessId } = await onboardBusiness(app, admin, {
      name: 'Saffron Kitchen',
      slug: 'saffron-kitchen',
      ownerEmail: 'saffron@snapscan.test',
      ownerName: 'Saffron Owner',
    });

    const catRes = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/categories`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ name: 'Mains', isActive: true });
    const catId = catRes.body.data.category.id as string;

    const hiddenCatRes = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/categories`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ name: 'Staff Specials', isActive: false });
    const hiddenCatId = hiddenCatRes.body.data.category.id as string;

    const item1Res = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/items`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        categoryId: catId,
        name: 'Paneer Tikka',
        basePrice: '200.00',
        dietaryType: 'VEG',
        pricingType: 'FIXED',
        availabilityStatus: 'AVAILABLE',
        isActive: true,
      });
    const item1Id = item1Res.body.data.item.id as string;

    const item2Res = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/items`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        categoryId: catId,
        name: 'Dal Makhani',
        basePrice: '100.00',
        dietaryType: 'VEG',
        pricingType: 'FIXED',
        availabilityStatus: 'OUT_OF_STOCK',
        isActive: true,
      });
    const item2Id = item2Res.body.data.item.id as string;

    await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/menu/items`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        categoryId: hiddenCatId,
        name: 'Hidden Chef Curry',
        basePrice: '300.00',
        dietaryType: 'VEG',
        pricingType: 'FIXED',
        availabilityStatus: 'AVAILABLE',
        isActive: true,
      });

    // Bulk decrease by 150.00 must rollback atomically because item2 (100.00) would go negative!
    const badBulk = await request(app)
      .patch(`/api/v1/admin/businesses/${businessId}/menu/items/bulk-update`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        itemIds: [item1Id, item2Id],
        action: 'DECREASE_PRICE_AMOUNT',
        amountOrPercent: '150.00',
        confirm: true,
      });
    expect(badBulk.status).toBe(400);

    // Verify item1 stayed 200.00
    const verifyItem1 = await request(app)
      .get(`/api/v1/admin/businesses/${businessId}/menu/items/${item1Id}`)
      .set('Cookie', admin.cookieHeader);
    expect(verifyItem1.body.data.item.basePrice).toBe('200.00');

    // Valid bulk 10% increase
    const goodBulk = await request(app)
      .patch(`/api/v1/admin/businesses/${businessId}/menu/items/bulk-update`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        itemIds: [item1Id, item2Id],
        action: 'INCREASE_PRICE_PERCENT',
        amountOrPercent: '10',
        confirm: true,
      });
    expect(goodBulk.status).toBe(200);
    expect(goodBulk.body.data.updatedCount).toBe(2);

    const updatedItem1 = await request(app)
      .get(`/api/v1/admin/businesses/${businessId}/menu/items/${item1Id}`)
      .set('Cookie', admin.cookieHeader);
    expect(updatedItem1.body.data.item.basePrice).toBe('220.00');

    // Social link validation: reject javascript: & phishing domain
    const xssLink = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/social-links`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        platform: 'WEBSITE',
        label: 'Bad',
        url: 'javascript:alert(1)',
      });
    expect(xssLink.status).toBe(400);

    const phishingIg = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/social-links`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        platform: 'INSTAGRAM',
        label: 'Fake IG',
        url: 'https://evil-phish.example/saffron',
      });
    expect(phishingIg.status).toBe(400);

    const validWa = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/social-links`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        platform: 'WHATSAPP',
        label: 'Order Desk',
        url: 'https://wa.me/919876543210',
        isActive: true,
      });
    expect(validWa.status).toBe(201);

    // Public menu hides OUT_OF_STOCK when showUnavailableItems=false, and excludes hidden category
    await request(app)
      .put(`/api/v1/admin/businesses/${businessId}/menu/settings`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        showProductImages: true,
        showDescriptions: true,
        showDietaryIndicators: true,
        showUnavailableItems: false,
        showFeaturedItems: true,
        showSocialLinks: true,
        defaultMenuView: 'GRID',
      });

    const publicMenu = await request(app).get('/api/v1/public/businesses/saffron-kitchen/menu');
    expect(publicMenu.status).toBe(200);
    expect(publicMenu.body.data.categories).toHaveLength(1);
    expect(publicMenu.body.data.categories[0].items.map((i: { name: string }) => i.name)).toEqual([
      'Paneer Tikka',
    ]);
    expect(publicMenu.body.data.socialLinks).toHaveLength(1);
  });

  it('enforces owner read-only access and strict cross-tenant isolation', async () => {
    const app = createApp({ disableRateLimit: true });
    const admin = await createAndLoginSuperAdmin(app);

    const bizA = await onboardBusiness(app, admin, {
      name: 'Owner A Bistro',
      slug: 'owner-a-bistro',
      ownerEmail: 'ownera@snapscan.test',
      ownerName: 'Owner A',
    });
    const bizB = await onboardBusiness(app, admin, {
      name: 'Owner B Lounge',
      slug: 'owner-b-lounge',
      ownerEmail: 'ownerb@snapscan.test',
      ownerName: 'Owner B',
    });

    const ownerASession = await loginWithCredentials(
      app,
      bizA.ownerUserId,
      'ownera@snapscan.test',
      bizA.tempPassword,
    );

    // Complete forced password change before calling owner workspace routes
    const changePwRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Cookie', ownerASession.cookieHeader)
      .set('X-CSRF-Token', ownerASession.csrfToken)
      .send({
        currentPassword: bizA.tempPassword,
        newPassword: 'OwnerAStrongPass#2026',
      });
    expect(changePwRes.status).toBe(200);

    const refreshedOwnerA = await loginWithCredentials(
      app,
      bizA.ownerUserId,
      'ownera@snapscan.test',
      'OwnerAStrongPass#2026',
    );

    // Owner A can read own menu bundle
    const ownBundle = await request(app)
      .get(`/api/v1/owner/businesses/${bizA.businessId}/menu/bundle`)
      .set('Cookie', refreshedOwnerA.cookieHeader);
    expect(ownBundle.status).toBe(200);

    // Owner A CANNOT read Owner B menu bundle
    const crossTenantBundle = await request(app)
      .get(`/api/v1/owner/businesses/${bizB.businessId}/menu/bundle`)
      .set('Cookie', refreshedOwnerA.cookieHeader);
    expect(crossTenantBundle.status).toBe(403);

    // Owner A CANNOT call Super Admin mutation routes even on their own business
    const adminWriteAttempt = await request(app)
      .post(`/api/v1/admin/businesses/${bizA.businessId}/menu/categories`)
      .set('Cookie', refreshedOwnerA.cookieHeader)
      .set('X-CSRF-Token', refreshedOwnerA.csrfToken)
      .send({ name: 'Unauthorized Category' });
    expect(adminWriteAttempt.status).toBe(403);

    // Sanity check audit records exist for onboarding/menu
    const auditCount = await prisma.auditLog.count({
      where: { businessId: bizA.businessId },
    });
    expect(auditCount).toBeGreaterThan(0);
  });
});
