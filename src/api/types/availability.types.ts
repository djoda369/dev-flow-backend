import { OmitType, PickType } from '@nestjs/swagger';
import { Ref } from '@typegoose/typegoose';
import { Exclude, Type } from 'class-transformer';
import { IsMongoId, IsOptional, ValidateNested } from 'class-validator';

import { Availability } from 'api/models/availability.model';
import { Product } from 'api/models/product.model';

import { FilterMeta } from './filter.types';

// create
export class CreateAvailabilityBody extends OmitType(Availability, [
  '__v',
  '_id',
]) {
  @IsMongoId()
  public product: Ref<Product>;
}

export class AvailabilityType extends OmitType(Availability, [
  '__v',
  'product',
]) {
  @ValidateNested()
  @Type(() => Product)
  product: Product;
}

// update
export class UpdateAvailabilityBody extends OmitType(Availability, [
  '__v',
  '_id',
  'date',
]) {
  @IsMongoId()
  public product: Ref<Product>;
}

// export class UpdateAvailabilityCompletedStatus {
//   @IsBoolean()
//   public completed: boolean;
// }

export class UpdateAvailabilityCompletedStatus extends PickType(Availability, [
  'completed',
]) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

//Filter
export class FilterAvailabilityResponse {
  @ValidateNested({ each: true })
  @Type(() => AvailabilityType)
  data: AvailabilityType[];

  @ValidateNested()
  meta: FilterMeta;
}

export class FilterAvailabilityResponseList {
  @ValidateNested({ each: true })
  @Type(() => AvailabilityType)
  data: AvailabilityType[];
}

export class FilterSingleAvailabilityResponse {
  @ValidateNested()
  @Type(() => AvailabilityType)
  data: AvailabilityType;
}
