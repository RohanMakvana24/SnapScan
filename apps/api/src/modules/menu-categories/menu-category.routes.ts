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
import { MenuCategoryController } from './menu-category.controller';
import {
  archiveMenuCategoryQuerySchema,
  createMenuCategoryBodySchema,
  listMenuCategoriesQuerySchema,
  menuBusinessParamsSchema,
  menuCategoryParamsSchema,
  reorderMenuCategoriesBodySchema,
  updateMenuCategoryBodySchema,
} from './menu-category.validation';

export function createAdminMenuCategoryRouter(): Router {
  const router = Router();
  const controller = new MenuCategoryController();

  router.use(authenticate, requireSuperAdmin);

  router.get(
    '/businesses/:businessId/menu/categories',
    validate({ params: menuBusinessParamsSchema, query: listMenuCategoriesQuerySchema }),
    asyncHandler(controller.listAdmin),
  );

  router.post(
    '/businesses/:businessId/menu/categories',
    csrfProtectionMiddleware,
    validate({ params: menuBusinessParamsSchema, body: createMenuCategoryBodySchema }),
    asyncHandler(controller.create),
  );

  // Static route MUST precede dynamic /:categoryId
  router.patch(
    '/businesses/:businessId/menu/categories/reorder',
    csrfProtectionMiddleware,
    validate({ params: menuBusinessParamsSchema, body: reorderMenuCategoriesBodySchema }),
    asyncHandler(controller.reorder),
  );

  router.get(
    '/businesses/:businessId/menu/categories/:categoryId',
    validate({ params: menuCategoryParamsSchema }),
    asyncHandler(controller.getOne),
  );

  router.patch(
    '/businesses/:businessId/menu/categories/:categoryId',
    csrfProtectionMiddleware,
    validate({ params: menuCategoryParamsSchema, body: updateMenuCategoryBodySchema }),
    asyncHandler(controller.update),
  );

  router.delete(
    '/businesses/:businessId/menu/categories/:categoryId',
    csrfProtectionMiddleware,
    validate({ params: menuCategoryParamsSchema, query: archiveMenuCategoryQuerySchema }),
    asyncHandler(controller.archive),
  );

  return router;
}

export function createOwnerMenuCategoryRouter(): Router {
  const router = Router();
  const controller = new MenuCategoryController();

  router.use(authenticate, requireBusinessOwner);

  router.get(
    '/businesses/:businessId/menu/categories',
    validate({ params: menuBusinessParamsSchema }),
    requireBusinessAccess({ allowSuperAdmin: false, requireActive: true }),
    asyncHandler(controller.listOwner),
  );

  return router;
}
