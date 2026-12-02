import { Router } from 'express';
import { asyncHandler } from '../../middlewares/async-handler';
import {
  authenticate,
  requireBusinessAccess,
  requireBusinessOwner,
  requireSuperAdmin,
} from '../../middlewares/auth.middleware';
import { csrfProtectionMiddleware } from '../../middlewares/csrf';
import { validate } from '../../middlewares/validate';
import { publicBusinessSlugParamsSchema } from '../businesses/business.validation';
import { MenuSettingsController } from './menu-settings.controller';
import {
  menuSettingsBusinessParamsSchema,
  updateMenuSettingsBodySchema,
} from './menu-settings.validation';

export function createAdminMenuSettingsRouter(): Router {
  const router = Router();
  const controller = new MenuSettingsController();

  router.use(authenticate, requireSuperAdmin);

  router.get(
    '/businesses/:businessId/menu/settings',
    validate({ params: menuSettingsBusinessParamsSchema }),
    asyncHandler(controller.get),
  );

  router.put(
    '/businesses/:businessId/menu/settings',
    csrfProtectionMiddleware,
    validate({ params: menuSettingsBusinessParamsSchema, body: updateMenuSettingsBodySchema }),
    asyncHandler(controller.update),
  );

  router.get(
    '/businesses/:businessId/menu/bundle',
    validate({ params: menuSettingsBusinessParamsSchema }),
    asyncHandler(controller.getBundle),
  );

  return router;
}

export function createOwnerMenuSettingsRouter(): Router {
  const router = Router();
  const controller = new MenuSettingsController();

  router.use(authenticate, requireBusinessOwner);

  router.get(
    '/businesses/:businessId/menu/settings',
    validate({ params: menuSettingsBusinessParamsSchema }),
    requireBusinessAccess({ allowSuperAdmin: false, requireActive: true }),
    asyncHandler(controller.get),
  );

  router.get(
    '/businesses/:businessId/menu/bundle',
    validate({ params: menuSettingsBusinessParamsSchema }),
    requireBusinessAccess({ allowSuperAdmin: false, requireActive: true }),
    asyncHandler(controller.getBundle),
  );

  return router;
}

export function createPublicMenuRouter(): Router {
  const router = Router();
  const controller = new MenuSettingsController();

  router.get(
    '/businesses/:slug/menu',
    validate({ params: publicBusinessSlugParamsSchema }),
    asyncHandler(controller.getPublicMenu),
  );

  return router;
}
