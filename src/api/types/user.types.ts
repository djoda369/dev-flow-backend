import { OmitType, PickType } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import { IsEnum, IsOptional, IsString, ValidateNested } from 'class-validator';

import { Roles, User } from 'api/models/user.model';

import { FilterMeta } from './filter.types';

//* Create User
export class CreateUserBody extends OmitType(User, ['__v', '_id']) {
  @Expose()
  @IsString()
  public password: string;

  @Expose()
  @IsOptional()
  @IsString()
  public phone?: string;
}

export class CreatePublicUserBody extends OmitType(User, [
  '__v',
  '_id',
  'role',
]) {
  @Expose()
  @IsString()
  public password: string;

  @Expose()
  @IsOptional()
  @IsString()
  public phone?: string;
}

export class UpdateUserBody extends PickType(User, [
  'name',
  'role',
  'profileImage',
  'phone',
]) {
  @IsEnum(Roles)
  public role: Roles;
}

export class PutMeBody extends PickType(User, [
  'name',
  'profileImage',
  'phone',
]) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

export class UpdateUserPublicBody {
  @Expose()
  @IsOptional()
  @IsString()
  public name?: string;

  @Expose()
  @IsOptional()
  @IsString()
  public email?: string;

  @Expose()
  @IsOptional()
  @IsString()
  public profileImage?: string;

  @Expose()
  @IsOptional()
  @IsString()
  public phone?: string;
}

export class PostForgotPassword {
  @IsString()
  public email: string;
}

export class SetNewPasswordBody {
  @IsString()
  public userId: string;

  @IsString()
  public newPassword: string;
}

//* User Login
export class LoginUserBody {
  @IsString()
  email: string;

  @IsString()
  password: string;
}

export class LoginUserResponse {
  @IsString()
  token: string;
}

//* Filter User
export class FilterSingleUserResponse {
  @ValidateNested()
  @Type(() => User)
  data: User;
}

export class FilterUserResponse {
  @ValidateNested({ each: true })
  @Type(() => User)
  data: User[];

  @ValidateNested()
  meta: FilterMeta;
}
