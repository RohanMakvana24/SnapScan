import { Router } from 'express';
import { asyncHandler } from '../../middlewares/async-handler';
import { authenticate, requireSuperAdmin } from '../../middlewares/auth.middleware';
import { csrfProtectionMiddleware } from '../../middlewares/csrf';
import { validate } from '../../middlewares/validate';
import { MenuVariantController } from './menu-variant.controller';
import {
  createMenuVariantBodySchema,
  menuItemVariantParentParamsSchema,
  menuVariantParamsSchema,
  updateMenuVariantBodySchema,
} from './menu-variant.validation';

export function createAdminMenuVariantRouter(): Router {
  const router = Router();
  const controller = new MenuVariantController();

  router.use(authenticate, requireSuperAdmin);

  router.get(
    '/businesses/:businessId/menu/items/:itemId/variants',
    validate({ params: menuItemVariantParentParamsSchema }),
    asyncHandler(controller.list),
  );

  router.post(
    '/businesses/:businessId/menu/items/:itemId/variants',
    csrfProtectionMiddleware,
    validate({ params: menuItemVariantParentParamsSchema, body: createMenuVariantBodySchema }),
    asyncHandler(controller.create),
  );

  router.patch(
    '/businesses/:businessId/menu/items/:itemId/variants/:variantId',
    csrfProtectionMiddleware,
    validate({ params: menuVariantParamsSchema, body: updateMenuVariantBodySchema }),
    asyncHandler(controller.update),
  );

  router.delete(
    '/businesses/:businessId/menu/items/:itemId/variants/:variantId',
    csrfProtectionMiddleware,
    validate({ params: menuVariantParamsSchema }),
    asyncHandler(controller.remove),
  );

  return router;
}
