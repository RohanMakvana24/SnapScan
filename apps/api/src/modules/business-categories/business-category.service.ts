import type { BusinessCategoryDto } from '@snapscan/shared';
import { ValidationError } from '../../core/errors/app-error';
import type { PrismaDbClient } from '../audit/audit.repository';
import { BusinessCategoryRepository } from './business-category.repository';

export class BusinessCategoryService {
  constructor(private readonly repository = new BusinessCategoryRepository()) {}

  public async listCategories(includeInactive = false): Promise<BusinessCategoryDto[]> {
    return this.repository.listCategories({ includeInactive });
  }

  public async assertActiveCategory(
    categoryId: string,
    db?: PrismaDbClient,
  ): Promise<BusinessCategoryDto> {
    const category = await this.repository.findById(categoryId, db);
    if (!category || !category.isActive) {
      throw new ValidationError('Selected business category is invalid or inactive', [
        { field: 'categoryId', message: 'Choose an active business category' },
      ]);
    }
    return category;
  }
}
