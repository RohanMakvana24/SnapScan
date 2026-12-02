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
import { MenuItemController } from './menu-item.controller';
import {
  bulkUpdateMenuItemsBodySchema,
  createMenuItemBodySchema,
  listMenuItemsQuerySchema,
  menuItemBusinessParamsSchema,
  menuItemParamsSchema,
  reorderMenuItemsBodySchema,
  updateMenuItemAvailabilityBodySchema,
  updateMenuItemBodySchema,
  updateMenuItemStatusBodySchema,
} from './menu-item.validation';

export function createAdminMenuItemRouter(): Router {
  const router = Router();
  const controller = new MenuItemController();

  router.use(authenticate, requireSuperAdmin);

  router.get(
    '/businesses/:businessId/menu/items',
    validate({ params: menuItemBusinessParamsSchema, query: listMenuItemsQuerySchema }),
    asyncHandler(controller.listAdmin),
  );

  router.post(
    '/businesses/:businessId/menu/items',
    csrfProtectionMiddleware,
    validate({ params: menuItemBusinessParamsSchema, body: createMenuItemBodySchema }),
    asyncHandler(controller.create),
  );

  // Static routes MUST precede dynamic /:itemId
  router.patch(
    '/businesses/:businessId/menu/items/reorder',
    csrfProtectionMiddleware,
    validate({ params: menuItemBusinessParamsSchema, body: reorderMenuItemsBodySchema }),
    asyncHandler(controller.reorder),
  );

  router.patch(
    '/businesses/:businessId/menu/items/bulk-update',
    csrfProtectionMiddleware,
    validate({ params: menuItemBusinessParamsSchema, body: bulkUpdateMenuItemsBodySchema }),
    asyncHandler(controller.bulkUpdate),
  );

  router.get(
    '/businesses/:businessId/menu/items/:itemId',
    validate({ params: menuItemParamsSchema }),
    asyncHandler(controller.getOne),
  );

  router.patch(
    '/businesses/:businessId/menu/items/:itemId',
    csrfProtectionMiddleware,
    validate({ params: menuItemParamsSchema, body: updateMenuItemBodySchema }),
    asyncHandler(controller.update),
  );

  router.delete(
    '/businesses/:businessId/menu/items/:itemId',
    csrfProtectionMiddleware,
    validate({ params: menuItemParamsSchema }),
    asyncHandler(controller.archive),
  );

  router.patch(
    '/businesses/:businessId/menu/items/:itemId/availability',
    csrfProtectionMiddleware,
    validate({ params: menuItemParamsSchema, body: updateMenuItemAvailabilityBodySchema }),
    asyncHandler(controller.updateAvailability),
  );

  router.patch(
    '/businesses/:businessId/menu/items/:itemId/status',
    csrfProtectionMiddleware,
    validate({ params: menuItemParamsSchema, body: updateMenuItemStatusBodySchema }),
    asyncHandler(controller.updateStatus),
  );

  router.post(
    '/businesses/:businessId/menu/items/:itemId/duplicate',
    csrfProtectionMiddleware,
    validate({ params: menuItemParamsSchema }),
    asyncHandler(controller.duplicate),
  );

  return router;
}

export function createOwnerMenuItemRouter(): Router {
  const router = Router();
  const controller = new MenuItemController();

  router.use(authenticate, requireBusinessOwner);

  router.get(
    '/businesses/:businessId/menu/items',
    validate({ params: menuItemBusinessParamsSchema, query: listMenuItemsQuerySchema }),
    requireBusinessAccess({ allowSuperAdmin: false, requireActive: true }),
    asyncHandler(controller.listOwner),
  );

  router.get(
    '/businesses/:businessId/menu/items/:itemId',
    validate({ params: menuItemParamsSchema }),
    requireBusinessAccess({ allowSuperAdmin: false, requireActive: true }),
    asyncHandler(controller.getOne),
  );

  return router;
}
