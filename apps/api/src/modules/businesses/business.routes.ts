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
import { businessBrandingInputSchema } from '../business-branding/business-branding.validation';
import { updateBusinessHoursBodySchema } from '../business-hours/business-hours.validation';
import { BusinessController } from './business.controller';
import {
  businessIdParamsSchema,
  checkSlugQuerySchema,
  createBusinessBodySchema,
  listBusinessesQuerySchema,
  publicBusinessSlugParamsSchema,
  updateBusinessBodySchema,
  updateBusinessPublicationBodySchema,
  updateBusinessStatusBodySchema,
} from './business.validation';

export function createAdminBusinessRouter(): Router {
  const router = Router();
  const controller = new BusinessController();

  router.use(authenticate, requireSuperAdmin);

  // Static paths MUST precede dynamic /:businessId routes.
  router.get(
    '/businesses/check-slug',
    validate({ query: checkSlugQuerySchema }),
    asyncHandler(controller.checkSlug),
  );

  router.get(
    '/businesses',
    validate({ query: listBusinessesQuerySchema }),
    asyncHandler(controller.listAdmin),
  );

  router.post(
    '/businesses',
    csrfProtectionMiddleware,
    validate({ body: createBusinessBodySchema }),
    asyncHandler(controller.createAdmin),
  );

  router.get(
    '/businesses/:businessId',
    validate({ params: businessIdParamsSchema }),
    asyncHandler(controller.getAdminDetail),
  );

  router.put(
    '/businesses/:businessId',
    csrfProtectionMiddleware,
    validate({ params: businessIdParamsSchema, body: updateBusinessBodySchema }),
    asyncHandler(controller.updateAdmin),
  );

  router.put(
    '/businesses/:businessId/branding',
    csrfProtectionMiddleware,
    validate({ params: businessIdParamsSchema, body: businessBrandingInputSchema }),
    asyncHandler(controller.updateBranding),
  );

  router.put(
    '/businesses/:businessId/hours',
    csrfProtectionMiddleware,
    validate({ params: businessIdParamsSchema, body: updateBusinessHoursBodySchema }),
    asyncHandler(controller.updateHours),
  );

  router.patch(
    '/businesses/:businessId/status',
    csrfProtectionMiddleware,
    validate({ params: businessIdParamsSchema, body: updateBusinessStatusBodySchema }),
    asyncHandler(controller.updateStatus),
  );

  router.patch(
    '/businesses/:businessId/publication',
    csrfProtectionMiddleware,
    validate({ params: businessIdParamsSchema, body: updateBusinessPublicationBodySchema }),
    asyncHandler(controller.updatePublication),
  );

  router.delete(
    '/businesses/:businessId',
    csrfProtectionMiddleware,
    validate({ params: businessIdParamsSchema }),
    asyncHandler(controller.archiveAdmin),
  );

  return router;
}

export function createOwnerBusinessRouter(): Router {
  const router = Router();
  const controller = new BusinessController();

  router.use(authenticate, requireBusinessOwner);

  router.get('/businesses', asyncHandler(controller.listOwnerBusinesses));

  router.get(
    '/businesses/:businessId',
    validate({ params: businessIdParamsSchema }),
    requireBusinessAccess({ allowSuperAdmin: false, requireActive: true }),
    asyncHandler(controller.getOwnerBusinessDetail),
  );

  return router;
}

export function createPublicBusinessRouter(): Router {
  const router = Router();
  const controller = new BusinessController();

  router.get(
    '/businesses/:slug',
    validate({ params: publicBusinessSlugParamsSchema }),
    asyncHandler(controller.getPublicProfile),
  );

  return router;
}
