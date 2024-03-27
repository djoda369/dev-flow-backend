import { OmitType } from '@nestjs/swagger';
import { Ref } from '@typegoose/typegoose';
import { Type } from 'class-transformer';
import { IsMongoId, ValidateNested } from 'class-validator';

import { Category } from 'api/models/category.model';
import { Product } from 'api/models/product.model';

import { FilterMeta } from './filter.types';

// create
export class CreateProductBody extends OmitType(Product, ['__v', '_id']) {
  @IsMongoId()
  public category: Ref<Category>;
}

// find
// export class ChallengeTypeForPopulatePopulated extends OmitType(Product, [
//   '__v',
// ]) {
//   @Type(() => Document)
//   public challenge: Document;
// }

export class ProductType extends OmitType(Product, ['__v', 'category']) {
  @ValidateNested()
  @Type(() => Category)
  category: Category;
}

// update
export class UpdateProductBody extends OmitType(Product, ['__v', '_id']) {
  @IsMongoId()
  public category: Ref<Category>;
}

// export class UpdateProductPublishedStatus {
//   @IsBoolean()
//   public published: boolean;
// }

//Filter
export class FilterProductResponse {
  @ValidateNested({ each: true })
  @Type(() => ProductType)
  data: ProductType[];

  @ValidateNested()
  meta: FilterMeta;
}

export class FilterProductResponseList {
  @ValidateNested({ each: true })
  @Type(() => ProductType)
  data: ProductType[];
}

export class FilterSingleProductResponse {
  @ValidateNested()
  @Type(() => ProductType)
  data: ProductType;
}
