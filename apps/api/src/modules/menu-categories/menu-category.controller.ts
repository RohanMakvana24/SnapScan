import type { Request, Response } from 'express';
import { sendSuccess } from '../../core/responses/api-response';
import { MenuCategoryService } from './menu-category.service';
import type { CreateMenuCategoryInput, UpdateMenuCategoryInput } from './menu-category.validation';

export class MenuCategoryController {
  constructor(private readonly service = new MenuCategoryService()) {}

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
    const query = (res.locals.validated?.query ?? {}) as { includeArchived?: boolean };
    const categories = await this.service.listCategories(this.buildCtx(req, businessId), {
      includeArchived: Boolean(query.includeArchived),
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu categories retrieved successfully',
      data: { categories },
      requestId: req.requestId,
    });
  };

  public listOwner = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const categories = await this.service.listCategories(this.buildCtx(req, businessId), {
      includeArchived: false,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu categories retrieved successfully',
      data: { categories },
      requestId: req.requestId,
    });
  };

  public getOne = async (req: Request, res: Response): Promise<void> => {
    const { businessId, categoryId } = res.locals.validated?.params as {
      businessId: string;
      categoryId: string;
    };
    const category = await this.service.getCategoryById(this.buildCtx(req, businessId), categoryId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu category retrieved successfully',
      data: { category },
      requestId: req.requestId,
    });
  };

  public create = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as CreateMenuCategoryInput;
    const category = await this.service.createCategory(this.buildCtx(req, businessId), body);

    sendSuccess(res, {
      statusCode: 201,
      message: 'Menu category created successfully',
      data: { category },
      requestId: req.requestId,
    });
  };

  public update = async (req: Request, res: Response): Promise<void> => {
    const { businessId, categoryId } = res.locals.validated?.params as {
      businessId: string;
      categoryId: string;
    };
    const body = res.locals.validated?.body as UpdateMenuCategoryInput;
    const category = await this.service.updateCategory(
      this.buildCtx(req, businessId),
      categoryId,
      body,
    );

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu category updated successfully',
      data: { category },
      requestId: req.requestId,
    });
  };

  public reorder = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as { orderedIds: string[] };
    const categories = await this.service.reorderCategories(
      this.buildCtx(req, businessId),
      body.orderedIds,
    );

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu categories reordered successfully',
      data: { categories },
      requestId: req.requestId,
    });
  };

  public archive = async (req: Request, res: Response): Promise<void> => {
    const { businessId, categoryId } = res.locals.validated?.params as {
      businessId: string;
      categoryId: string;
    };
    const query = (res.locals.validated?.query ?? {}) as { moveItemsToCategoryId?: string };
    const category = await this.service.archiveCategory(
      this.buildCtx(req, businessId),
      categoryId,
      {
        moveItemsToCategoryId: query.moveItemsToCategoryId,
      },
    );

    sendSuccess(res, {
      statusCode: 200,
      message: 'Menu category archived safely',
      data: { category },
      requestId: req.requestId,
    });
  };
}
