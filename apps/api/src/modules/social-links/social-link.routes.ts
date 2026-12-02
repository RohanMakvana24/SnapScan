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
import { SocialLinkController } from './social-link.controller';
import {
  createSocialLinkBodySchema,
  reorderSocialLinksBodySchema,
  socialLinkBusinessParamsSchema,
  socialLinkParamsSchema,
  updateSocialLinkBodySchema,
} from './social-link.validation';

export function createAdminSocialLinkRouter(): Router {
  const router = Router();
  const controller = new SocialLinkController();

  router.use(authenticate, requireSuperAdmin);

  router.get(
    '/businesses/:businessId/social-links',
    validate({ params: socialLinkBusinessParamsSchema }),
    asyncHandler(controller.list),
  );

  router.post(
    '/businesses/:businessId/social-links',
    csrfProtectionMiddleware,
    validate({ params: socialLinkBusinessParamsSchema, body: createSocialLinkBodySchema }),
    asyncHandler(controller.create),
  );

  // Static route MUST precede dynamic /:linkId
  router.patch(
    '/businesses/:businessId/social-links/reorder',
    csrfProtectionMiddleware,
    validate({ params: socialLinkBusinessParamsSchema, body: reorderSocialLinksBodySchema }),
    asyncHandler(controller.reorder),
  );

  router.patch(
    '/businesses/:businessId/social-links/:linkId',
    csrfProtectionMiddleware,
    validate({ params: socialLinkParamsSchema, body: updateSocialLinkBodySchema }),
    asyncHandler(controller.update),
  );

  router.delete(
    '/businesses/:businessId/social-links/:linkId',
    csrfProtectionMiddleware,
    validate({ params: socialLinkParamsSchema }),
    asyncHandler(controller.remove),
  );

  return router;
}

export function createOwnerSocialLinkRouter(): Router {
  const router = Router();
  const controller = new SocialLinkController();

  router.use(authenticate, requireBusinessOwner);

  router.get(
    '/businesses/:businessId/social-links',
    validate({ params: socialLinkBusinessParamsSchema }),
    requireBusinessAccess({ allowSuperAdmin: false, requireActive: true }),
    asyncHandler(controller.list),
  );

  return router;
}
