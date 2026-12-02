import type { Request, Response } from 'express';
import { sendSuccess } from '../../core/responses/api-response';
import { MenuSettingsService } from './menu-settings.service';
import type { UpdateMenuSettingsInput } from './menu-settings.validation';

export class MenuSettingsController {
  constructor(private readonly service = new MenuSettingsService()) {}

  private buildCtx(req: Request, businessId: string) {
    return {
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      businessId,
      requestId: req.requestId,
    };
  }

  public get = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const settings = await this.service.getSettings(this.buildCtx(req, businessId));

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu settings retrieved successfully',
      data: { settings },
      requestId: req.requestId,
    });
  };

  public update = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as UpdateMenuSettingsInput;
    const settings = await this.service.updateSettings(this.buildCtx(req, businessId), body);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu settings updated successfully',
      data: { settings },
      requestId: req.requestId,
    });
  };

  public getBundle = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const bundle = await this.service.getBusinessMenu(this.buildCtx(req, businessId));

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business menu retrieved successfully',
      data: bundle,
      requestId: req.requestId,
    });
  };

  public getPublicMenu = async (req: Request, res: Response): Promise<void> => {
    const { slug } = res.locals.validated?.params as { slug: string };
    const menu = await this.service.getPublicBusinessMenu(slug);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Public business menu retrieved successfully',
      data: menu,
      requestId: req.requestId,
    });
  };
}
