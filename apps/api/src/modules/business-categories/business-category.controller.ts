import type { Request, Response } from 'express';
import { sendSuccess } from '../../core/responses/api-response';
import { BusinessCategoryService } from './business-category.service';

export class BusinessCategoryController {
  constructor(private readonly service = new BusinessCategoryService()) {}

  public list = async (_req: Request, res: Response): Promise<void> => {
    const query = (res.locals.validated?.query ?? {}) as { includeInactive?: boolean };
    const categories = await this.service.listCategories(Boolean(query.includeInactive));

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business categories retrieved successfully',
      data: { categories },
      requestId: _req.requestId,
    });
  };
}
