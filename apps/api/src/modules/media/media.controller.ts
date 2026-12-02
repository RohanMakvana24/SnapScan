import type { MediaPurpose } from '@snapscan/shared';
import type { Request, Response } from 'express';
import { ForbiddenError } from '../../core/errors/app-error';
import { sendSuccess } from '../../core/responses/api-response';
import { MediaService } from './media.service';

export class MediaController {
  constructor(private readonly mediaService = new MediaService()) {}

  public uploadImage = async (req: Request, res: Response): Promise<void> => {
    const body = res.locals.validated?.body as {
      purpose: MediaPurpose;
      businessId?: string;
      uploadSessionId?: string;
    };

    const asset = await this.mediaService.uploadImage({
      file: req.file,
      purpose: body.purpose,
      businessId: body.businessId,
      uploadSessionId: body.uploadSessionId,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 201,
      message: 'Image uploaded successfully',
      data: { asset },
      requestId: req.requestId,
    });
  };

  public getMediaContent = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { assetId: string };
    const result = await this.mediaService.getMediaContent(
      params.assetId,
      req.auth
        ? {
            userId: req.auth.userId,
            role: req.auth.role,
            businesses: req.auth.businesses,
          }
        : undefined,
    );

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', result.isPublic ? 'public, max-age=300' : 'private, no-store');
    res.status(200).send(result.buffer);
  };

  public deleteMediaAsset = async (req: Request, res: Response): Promise<void> => {
    if (!req.auth || req.auth.role !== 'SUPER_ADMIN') {
      throw new ForbiddenError('Super Admin access is required');
    }
    const params = res.locals.validated?.params as { assetId: string };

    await this.mediaService.deleteMediaAsset({
      assetId: params.assetId,
      actorId: req.auth.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Media asset removed',
      data: null,
      requestId: req.requestId,
    });
  };
}
