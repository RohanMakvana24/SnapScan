import { Router } from 'express';
import { createAuthRouter } from '../modules/auth/auth.routes';
import { createBusinessCategoryRouter } from '../modules/business-categories/business-category.routes';
import { createOwnerAdminRouter } from '../modules/business-owners/owner.routes';
import {
  createAdminBusinessRouter,
  createOwnerBusinessRouter,
  createPublicBusinessRouter,
} from '../modules/businesses/business.routes';
import { createMediaRouter } from '../modules/media/media.routes';
import {
  createAdminMenuCategoryRouter,
  createOwnerMenuCategoryRouter,
} from '../modules/menu-categories/menu-category.routes';
import {
  createAdminMenuItemRouter,
  createOwnerMenuItemRouter,
} from '../modules/menu-items/menu-item.routes';
import {
  createAdminMenuSettingsRouter,
  createOwnerMenuSettingsRouter,
  createPublicMenuRouter,
} from '../modules/menu-settings/menu-settings.routes';
import { createAdminMenuVariantRouter } from '../modules/menu-variants/menu-variant.routes';
import {
  createAdminSocialLinkRouter,
  createOwnerSocialLinkRouter,
} from '../modules/social-links/social-link.routes';
import type { DatabasePingFn } from '../modules/system/system.repository';
import { createSystemRouter } from '../modules/system/system.routes';

export function createV1Router(options?: {
  databasePingFn?: DatabasePingFn;
  disableRateLimit?: boolean;
  disableLoginRateLimit?: boolean;
}): Router {
  const router = Router();

  router.use(createSystemRouter(options?.databasePingFn));
  router.use('/auth', createAuthRouter({ disableLoginRateLimit: options?.disableLoginRateLimit }));
  router.use(createMediaRouter({ disableUploadRateLimit: options?.disableRateLimit }));
  router.use(createBusinessCategoryRouter());

  // Super Admin routes
  router.use('/admin', createOwnerAdminRouter());
  router.use('/admin', createAdminBusinessRouter());
  router.use('/admin', createAdminMenuCategoryRouter());
  router.use('/admin', createAdminMenuItemRouter());
  router.use('/admin', createAdminMenuVariantRouter());
  router.use('/admin', createAdminSocialLinkRouter());
  router.use('/admin', createAdminMenuSettingsRouter());

  // Business Owner read-only routes
  router.use('/owner', createOwnerBusinessRouter());
  router.use('/owner', createOwnerMenuCategoryRouter());
  router.use('/owner', createOwnerMenuItemRouter());
  router.use('/owner', createOwnerSocialLinkRouter());
  router.use('/owner', createOwnerMenuSettingsRouter());

  // Public customer read-only routes
  router.use('/public', createPublicBusinessRouter());
  router.use('/public', createPublicMenuRouter());

  return router;
}
