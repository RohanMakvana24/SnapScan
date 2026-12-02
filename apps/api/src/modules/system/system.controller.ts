import type { Request, Response } from 'express';
import { ERROR_CODES } from '@snapscan/shared';
import { sendError, sendSuccess } from '../../core/responses/api-response';
import type { SystemService } from './system.service';

export class SystemController {
  constructor(private readonly systemService: SystemService) {}

  public health = (req: Request, res: Response): void => {
    const data = this.systemService.getHealth();
    sendSuccess(res, {
      statusCode: 200,
      message: 'API is healthy',
      data,
      requestId: req.requestId,
    });
  };

  public ready = async (req: Request, res: Response): Promise<void> => {
    const readiness = await this.systemService.getReadiness();

    if (!readiness.ready) {
      sendError(res, {
        statusCode: 503,
        message: 'Database connection unavailable',
        code: ERROR_CODES.DATABASE_UNAVAILABLE,
        requestId: req.requestId,
      });
      return;
    }

    sendSuccess(res, {
      statusCode: 200,
      message: 'Service is ready',
      data: readiness.payload,
      requestId: req.requestId,
    });
  };
}
