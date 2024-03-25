import { PickType } from '@nestjs/swagger';
import { Exclude, Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';

import { MobilePassword } from 'api/models/mobile-password.model';

//* Create password
export class CreateMobilePasswordBody extends PickType(MobilePassword, [
  'password',
]) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

export class PostCheckPassword extends PickType(MobilePassword, ['password']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

//* Update password
export class UpdateCheckPassword extends PickType(MobilePassword, [
  'password',
]) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

//* Filter
export class FilterSingleMobilePassword {
  @ValidateNested({ each: true })
  @Type(() => MobilePassword)
  data: MobilePassword;
}
