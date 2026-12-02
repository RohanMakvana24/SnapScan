import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middlewares/async-handler';
import { authenticate, requireSuperAdmin } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate';
import { BusinessCategoryController } from './business-category.controller';

const listCategoriesQuerySchema = z
  .object({
    includeInactive: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .optional(),
  })
  .strict();

export function createBusinessCategoryRouter(): Router {
  const router = Router();
  const controller = new BusinessCategoryController();

  router.get(
    '/admin/business-categories',
    authenticate,
    requireSuperAdmin,
    validate({ query: listCategoriesQuerySchema }),
    asyncHandler(controller.list),
  );

  return router;
}
