import type { AvailabilityStatus } from '@snapscan/shared';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../core/responses/api-response';
import { MenuItemService } from './menu-item.service';
import type {
  BulkUpdateMenuItemsInput,
  CreateMenuItemInput,
  ListMenuItemsQuery,
  UpdateMenuItemInput,
} from './menu-item.validation';

export class MenuItemController {
  constructor(private readonly service = new MenuItemService()) {}

  private buildCtx(req: Request, businessId: string) {
    return {
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      businessId,
      requestId: req.requestId,
    };
  }

  public listAdmin = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const query = res.locals.validated?.query as ListMenuItemsQuery;
    const result = await this.service.listItems(this.buildCtx(req, businessId), query);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu items retrieved successfully',
      data: result,
      requestId: req.requestId,
    });
  };

  public listOwner = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const query = res.locals.validated?.query as ListMenuItemsQuery;
    const result = await this.service.listItems(this.buildCtx(req, businessId), query, {
      ownerReadOnly: true,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu items retrieved successfully',
      data: result,
      requestId: req.requestId,
    });
  };

  public getOne = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
    };
    const item = await this.service.getItemById(this.buildCtx(req, businessId), itemId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu item retrieved successfully',
      data: { item },
      requestId: req.requestId,
    });
  };

  public create = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as CreateMenuItemInput;
    const item = await this.service.createMenuItem(this.buildCtx(req, businessId), body);

    sendSuccess(res, {
      statusCode: 201,
      message: 'Menu item created successfully',
      data: { item },
      requestId: req.requestId,
    });
  };

  public update = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
    };
    const body = res.locals.validated?.body as UpdateMenuItemInput;
    const item = await this.service.updateMenuItem(this.buildCtx(req, businessId), itemId, body);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu item updated successfully',
      data: { item },
      requestId: req.requestId,
    });
  };

  public updateAvailability = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
    };
    const body = res.locals.validated?.body as { availabilityStatus: AvailabilityStatus };
    const item = await this.service.updateMenuItemAvailability(
      this.buildCtx(req, businessId),
      itemId,
      body.availabilityStatus,
    );

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu item availability updated',
      data: { item },
      requestId: req.requestId,
    });
  };

  public updateStatus = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
    };
    const body = res.locals.validated?.body as { isActive?: boolean; isFeatured?: boolean };
    const item = await this.service.updateMenuItemStatus(
      this.buildCtx(req, businessId),
      itemId,
      body,
    );

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu item status updated',
      data: { item },
      requestId: req.requestId,
    });
  };

  public duplicate = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
    };
    const item = await this.service.duplicateMenuItem(this.buildCtx(req, businessId), itemId);

    sendSuccess(res, {
      statusCode: 201,
      message: 'Menu item duplicated successfully',
      data: { item },
      requestId: req.requestId,
    });
  };

  public reorder = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as { categoryId?: string; orderedIds: string[] };
    const items = await this.service.reorderMenuItems(this.buildCtx(req, businessId), body);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu items reordered successfully',
      data: { items },
      requestId: req.requestId,
    });
  };

  public bulkUpdate = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as BulkUpdateMenuItemsInput;
    const result = await this.service.bulkUpdateMenuItems(this.buildCtx(req, businessId), body);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Bulk update applied successfully',
      data: result,
      requestId: req.requestId,
    });
  };

  public archive = async (req: Request, res: Response): Promise<void> => {
    const { businessId, itemId } = res.locals.validated?.params as {
      businessId: string;
      itemId: string;
    };
    const item = await this.service.archiveMenuItem(this.buildCtx(req, businessId), itemId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu item archived safely',
      data: { item },
      requestId: req.requestId,
    });
  };
}
