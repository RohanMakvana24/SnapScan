import type { Request, Response } from 'express';
import { sendSuccess } from '../../core/responses/api-response';
import { MenuVariantService } from './menu-variant.service';
import type { CreateMenuVariantInput, UpdateMenuVariantInput } from './menu-variant.validation';

export class MenuVariantController {
  constructor(private readonly service = new MenuVariantService()) {}

  private buildCtx(req: Request, businessId: string) {
    return {
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      businessId,
      requestId: req.requestId,
    };
  }

  public list = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
    };
    const variants = await this.service.listVariants(this.buildCtx(req, businessId), itemId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product variants retrieved successfully',
      data: { variants },
      requestId: req.requestId,
    });
  };

  public create = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
    };
    const body = res.locals.validated?.body as CreateMenuVariantInput;
    const variant = await this.service.createVariant(this.buildCtx(req, businessId), itemId, body);

    sendSuccess(res, {
      statusCode: 201,
      message: 'Product variant created successfully',
      data: { variant },
      requestId: req.requestId,
    });
  };

  public update = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId, variantId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
      variantId: string;
    };
    const body = res.locals.validated?.body as UpdateMenuVariantInput;
    const variant = await this.service.updateVariant(
      this.buildCtx(req, businessId),
      itemId,
      variantId,
      body,
    );

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product variant updated successfully',
      data: { variant },
      requestId: req.requestId,
    });
  };

  public remove = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId, variantId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
      variantId: string;
    };
    await this.service.removeVariant(this.buildCtx(req, businessId), itemId, variantId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product variant removed',
      data: null,
      requestId: req.requestId,
    });
  };
}
