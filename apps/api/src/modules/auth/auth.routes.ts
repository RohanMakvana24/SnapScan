import { Router } from 'express';
import { createLoginRateLimitMiddleware } from '../../config/security';
import { asyncHandler } from '../../middlewares/async-handler';
import { authenticate, authenticateAllowPasswordChange } from '../../middlewares/auth.middleware';
import { csrfProtectionMiddleware, verifyAllowedOriginMiddleware } from '../../middlewares/csrf';
import { validate } from '../../middlewares/validate';
import { AuthController } from './auth.controller';
import { changePasswordSchema, loginSchema, sessionIdParamsSchema } from './auth.validation';

export function createAuthRouter(options?: { disableLoginRateLimit?: boolean }): Router {
  const router = Router();
  const controller = new AuthController();
  const loginLimiter = options?.disableLoginRateLimit
    ? (_req: unknown, _res: unknown, next: () => void) => next()
    : createLoginRateLimitMiddleware();

  router.get('/csrf', controller.csrf);

  router.post(
    '/login',
    verifyAllowedOriginMiddleware,
    loginLimiter,
    validate({ body: loginSchema }),
    asyncHandler(controller.login),
  );

  router.post('/refresh', csrfProtectionMiddleware, asyncHandler(controller.refresh));

  router.post(
    '/logout',
    csrfProtectionMiddleware,
    authenticateAllowPasswordChange,
    asyncHandler(controller.logout),
  );

  router.post(
    '/logout-all',
    csrfProtectionMiddleware,
    authenticateAllowPasswordChange,
    asyncHandler(controller.logoutAll),
  );

  router.get('/me', authenticateAllowPasswordChange, asyncHandler(controller.me));

  router.post(
    '/change-password',
    csrfProtectionMiddleware,
    authenticateAllowPasswordChange,
    validate({ body: changePasswordSchema }),
    asyncHandler(controller.changePassword),
  );

  router.get('/sessions', authenticate, asyncHandler(controller.sessions));

  router.delete(
    '/sessions/:sessionId',
    csrfProtectionMiddleware,
    authenticate,
    validate({ params: sessionIdParamsSchema }),
    asyncHandler(controller.revokeSession),
  );

  return router;
}
