import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { CategoryType } from 'api/models/category-type.model';
import { Category } from 'api/models/category.modal';
import { CRUD } from 'utils/models/CRUD';

export class CategoryTypeService extends CRUD<CategoryType> {
  constructor(
    @Inject(CategoryType.name)
    categoryTypeModel: Model<CategoryType>,
    @Inject(Category.name)
    private categoryModel: Model<Category>,
  ) {
    super(CategoryType, categoryTypeModel, {
      searchFields: ['name'],
    });
  }

  /**
   * Proverava da li postoje kategorije vezane za category type
   */
  public async hasLinkedCategories(categoryTypeId: string): Promise<boolean> {
    const count = await this.categoryModel.countDocuments({
      type: categoryTypeId,
    });
    return count > 0;
  }
}
