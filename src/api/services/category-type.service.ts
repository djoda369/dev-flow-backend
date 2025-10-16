import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { CategoryType } from 'api/models/category-type.model';
import { CRUD } from 'utils/models/CRUD';

export class CategoryTypeService extends CRUD<CategoryType> {
  constructor(
    @Inject(CategoryType.name)
    categoryTypeModel: Model<CategoryType>,
  ) {
    super(CategoryType, categoryTypeModel, {
      searchFields: ['name'],
    });
  }
}
