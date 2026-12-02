import type { RequestHandler } from 'express';
import { Router } from 'express';
import multer, { MulterError } from 'multer';
import { getEnv } from '../../config/env';
import { createUploadRateLimitMiddleware } from '../../config/security';
import { ValidationError } from '../../core/errors/app-error';
import { asyncHandler } from '../../middlewares/async-handler';
import {
  authenticate,
  optionalAuthenticate,
  requireSuperAdmin,
} from '../../middlewares/auth.middleware';
import { csrfProtectionMiddleware } from '../../middlewares/csrf';
import { validate } from '../../middlewares/validate';
import { MediaController } from './media.controller';
import { mediaAssetIdParamsSchema, uploadMediaBodySchema } from './media.validation';

function createSingleImageUploadMiddleware(): RequestHandler {
  return (req, res, next) => {
    const env = getEnv();
    const maxBytes = env.MAX_IMAGE_SIZE_MB * 1024 * 1024;
    const uploader = multer({
      storage: multer.memoryStorage(),
      limits: {
        fileSize: maxBytes,
        files: 1,
      },
    }).single('file');

    uploader(req, res, (err) => {
      if (!err) {
        next();
        return;
      }

      if (err instanceof MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          next(
            new ValidationError(
              `Image exceeds maximum allowed size of ${env.MAX_IMAGE_SIZE_MB} MB`,
              [{ field: 'file', message: `Maximum image size is ${env.MAX_IMAGE_SIZE_MB} MB` }],
            ),
          );
          return;
        }
        next(
          new ValidationError('Invalid multipart upload payload', [
            { field: 'file', message: err.message },
          ]),
        );
        return;
      }

      next(err);
    });
  };
}

export function createMediaRouter(options: { disableUploadRateLimit?: boolean } = {}): Router {
  const router = Router();
  const controller = new MediaController();
  const uploadMiddleware = createSingleImageUploadMiddleware();

  const uploadLimiter = options.disableUploadRateLimit ? [] : [createUploadRateLimitMiddleware()];

  router.post(
    '/admin/media/upload',
    authenticate,
    requireSuperAdmin,
    csrfProtectionMiddleware,
    ...uploadLimiter,
    uploadMiddleware,
    validate({ body: uploadMediaBodySchema }),
    asyncHandler(controller.uploadImage),
  );

  router.delete(
    '/admin/media/:assetId',
    authenticate,
    requireSuperAdmin,
    csrfProtectionMiddleware,
    validate({ params: mediaAssetIdParamsSchema }),
    asyncHandler(controller.deleteMediaAsset),
  );

  router.get(
    '/media/:assetId/content',
    optionalAuthenticate,
    validate({ params: mediaAssetIdParamsSchema }),
    asyncHandler(controller.getMediaContent),
  );

  return router;
}
