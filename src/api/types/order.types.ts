import { OmitType, PickType } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import { IsNumber, IsOptional, ValidateNested } from 'class-validator';

import { Order } from 'api/models/orders.model';
import { Product } from 'api/models/product.model';

import { FilterMeta } from './filter.types';

// create
export class CreateOrderBody extends OmitType(Order, ['__v', '_id']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

export class ProductWithMesurmentsType {
  @IsNumber()
  public lynxGirth: number;

  @IsNumber()
  public toeCircumference: number;

  @IsNumber()
  public footLength: number;

  @IsNumber()
  public size: number;

  @ValidateNested()
  @Type(() => Product)
  public product: Product;
}

export class OrderType extends OmitType(Order, [
  '__v',
  'productWithMesurments',
]) {
  @Expose()
  @ValidateNested({ each: true })
  @Type(() => ProductWithMesurmentsType)
  public productWithMesurments: ProductWithMesurmentsType[];
}

// update
export class UpdateOrderBody extends OmitType(Order, ['__v', '_id', 'date']) {
  @Exclude()
  @IsOptional()
  protected _: null;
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
