import { OmitType, PickType } from '@nestjs/swagger';
import { Ref } from '@typegoose/typegoose';
import { Exclude, Type } from 'class-transformer';
import { IsMongoId, IsOptional, ValidateNested } from 'class-validator';

import { Order } from 'api/models/orders.model';
import { Product } from 'api/models/product.model';

import { FilterMeta } from './filter.types';

// create
export class CreateOrderBody extends OmitType(Order, ['__v', '_id']) {
  @IsMongoId()
  public product: Ref<Product>;
}

export class OrderType extends OmitType(Order, ['__v', 'product']) {
  @ValidateNested()
  @Type(() => Product)
  product: Product;
}

// update
export class UpdateOrderBody extends OmitType(Order, ['__v', '_id', 'date']) {
  @IsMongoId()
  public product: Ref<Product>;
}

// export class UpdateOrderCompletedStatus {
//   @IsBoolean()
//   public completed: boolean;
// }

export class UpdateOrderCompletedStatus extends PickType(Order, ['completed']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

//Filter
export class FilterOrderResponse {
  @ValidateNested({ each: true })
  @Type(() => OrderType)
  data: OrderType[];

  @ValidateNested()
  meta: FilterMeta;
}

export class FilterOrderResponseList {
  @ValidateNested({ each: true })
  @Type(() => OrderType)
  data: OrderType[];
}

export class FilterSingleOrderResponse {
  @ValidateNested()
  @Type(() => OrderType)
  data: OrderType;
}
