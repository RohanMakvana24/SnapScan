import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middlewares/async-handler';
import { authenticate, requireSuperAdmin } from '../../middlewares/auth.middleware';
import { csrfProtectionMiddleware } from '../../middlewares/csrf';
import { validate } from '../../middlewares/validate';
import { OwnerController } from './owner.controller';
import {
  assignBusinessOwnerBodySchema,
  businessOwnerParamsSchema,
  createOwnerBodySchema,
  listOwnersQuerySchema,
  ownerIdParamsSchema,
  updateOwnerBodySchema,
  updateOwnerStatusBodySchema,
} from './owner.validation';

const businessIdParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
  })
  .strict();

export function createOwnerAdminRouter(): Router {
  const router = Router();
  const controller = new OwnerController();

  router.use(authenticate, requireSuperAdmin);

  router.get('/owners', validate({ query: listOwnersQuerySchema }), asyncHandler(controller.list));
  router.post(
    '/owners',
    csrfProtectionMiddleware,
    validate({ body: createOwnerBodySchema }),
    asyncHandler(controller.create),
  );
  router.get(
    '/owners/:ownerId',
    validate({ params: ownerIdParamsSchema }),
    asyncHandler(controller.getDetail),
  );
  router.patch(
    '/owners/:ownerId',
    csrfProtectionMiddleware,
    validate({ params: ownerIdParamsSchema, body: updateOwnerBodySchema }),
    asyncHandler(controller.update),
  );
  router.patch(
    '/owners/:ownerId/status',
    csrfProtectionMiddleware,
    validate({ params: ownerIdParamsSchema, body: updateOwnerStatusBodySchema }),
    asyncHandler(controller.updateStatus),
  );
  router.post(
    '/owners/:ownerId/reset-password',
    csrfProtectionMiddleware,
    validate({ params: ownerIdParamsSchema }),
    asyncHandler(controller.resetPassword),
  );

  router.post(
    '/businesses/:businessId/owners',
    csrfProtectionMiddleware,
    validate({ params: businessIdParamsSchema, body: assignBusinessOwnerBodySchema }),
    asyncHandler(controller.assignToBusiness),
  );
  router.delete(
    '/businesses/:businessId/owners/:ownerId',
    csrfProtectionMiddleware,
    validate({ params: businessOwnerParamsSchema }),
    asyncHandler(controller.removeFromBusiness),
  );

  return router;
}
