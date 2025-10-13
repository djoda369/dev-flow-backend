import { OmitType } from '@nestjs/swagger';
import { Ref } from '@typegoose/typegoose';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDate,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

import { Reservation, ReservationUserInfo } from 'api/models/reservation.modal';
import { Service } from 'api/models/service.modal';
import { User } from 'api/models/user.model';

import { FilterMeta } from './filter.types';

/** ---------- XOR validator: mora postojati ili user ili userInfo ---------- */
@ValidatorConstraint({ name: 'UserOrUserInfo', async: false })
class UserOrUserInfoConstraint implements ValidatorConstraintInterface {
  validate(_: any, args: any) {
    const obj = args.object as {
      user?: Ref<User>;
      userInfo?: ReservationUserInfo;
    };
    const hasUser = !!obj?.user;
    const hasGuest =
      !!obj?.userInfo &&
      !!(obj.userInfo as any).name &&
      // phone/email nisu obavezni, ali ime je minimum
      typeof (obj.userInfo as any).name === 'string' &&
      (obj.userInfo as any).name.trim().length > 0;

    return hasUser || hasGuest;
  }

  defaultMessage() {
    return 'Reservation must include either "user" (registered) or "userInfo" (guest).';
  }
}

/** -------------------- INPUT TYPES FOR SERVICES -------------------- */
/**
 * Input type za kreiranje servisa u rezervaciji.
 * Frontend šalje ovo za svaki servis koji želi da rezerviše.
 */
export class CreateReservationServiceInput {
  @IsMongoId()
  public serviceId!: string;

  @IsOptional()
  @IsString()
  public variantTitle?: string;
}

/** -------------------- CREATE -------------------- */
/**
 * Create – dobija sva polja iz Reservation (bez __v i _id),
 * ali eksplicitno tražimo: services (niz) i employee kao MongoID,
 * dopuštamo user (MongoID) I/ILI userInfo (ugnežden).
 */
export class CreateReservationBody extends OmitType(Reservation, [
  '__v',
  '_id',
  'services',
  'totalPrice',
  'totalDuration',
]) {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateReservationServiceInput)
  public services!: CreateReservationServiceInput[];

  @IsMongoId()
  public employee!: Ref<User>;

  @IsOptional()
  @IsMongoId()
  public user?: Ref<User>;

  @IsOptional()
  @ValidateNested()
  @Type(() => ReservationUserInfo)
  public userInfo?: ReservationUserInfo;

  @Validate(UserOrUserInfoConstraint)
  // @ts-ignore - validator guard
  private _xorGuard!: never; // samo da zakačimo class-level validator
}

/** -------------------- RESERVATION FLOW TYPES -------------------- */
export class AvailableEmployee {
  @IsMongoId()
  public _id!: string;

  public name!: string;
  public email?: string;
  public phone?: string;
  public profilePicture?: string;
  public languages?: string[];
}

export class AvailableTimeSlot {
  public time!: string; // Format: "HH:mm"
  public available!: boolean;
  public reason?: string; // If not available, why
}

export class AvailableDay {
  public date!: string; // Format: "YYYY-MM-DD"
  public available!: boolean;
  public reason?: string; // If not available, why
}

export class CreateReservationFlowBody {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateReservationServiceInput)
  public services!: CreateReservationServiceInput[];

  @IsMongoId()
  public employee!: Ref<User>;

  @IsOptional()
  @IsMongoId()
  public user?: Ref<User>;

  @IsOptional()
  @ValidateNested()
  @Type(() => ReservationUserInfo)
  public userInfo?: ReservationUserInfo;

  @IsDate()
  @Type(() => Date)
  public startDateTime!: Date | string;

  @Validate(UserOrUserInfoConstraint)
  // @ts-ignore - validator guard
  private _xorGuard!: never;
}

/** -------------------- RESPONSE TYPES -------------------- */
/**
 * ReservationServiceItemType – servis item sa popolovanim Service dokumentom.
 */
export class ReservationServiceItemType {
  @ValidateNested()
  @Type(() => Service)
  public service!: Service;

  @IsOptional()
  @IsString()
  public variantTitle?: string;

  @IsNumber()
  public price!: number;

  @IsNumber()
  public duration!: number;

  @IsNumber()
  public order!: number;
}

/**
 * ReservationType – šta vraćaš ka FE nakon popolata.
 * Ovde obično želiš da su `services` popolovani, isto važi i za `employee`, a često i `user`.
 */
export class ReservationType extends OmitType(Reservation, [
  '__v',
  'services',
  'employee',
  'user',
]) {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReservationServiceItemType)
  services!: ReservationServiceItemType[];

  @ValidateNested()
  @Type(() => User)
  employee!: User;

  @IsOptional()
  @ValidateNested()
  @Type(() => User)
  user?: User;
}

/** -------------------- UPDATE -------------------- */
/**
 * Update – isto kao create (bez __v i _id),
 * dozvoli menjanje services/employee/user/userInfo, uz isti XOR uslov.
 */
export class UpdateReservationBody extends OmitType(Reservation, [
  '__v',
  '_id',
  'startDateTime',
  'endDateTime',
  'services',
  'totalPrice',
  'totalDuration',
]) {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateReservationServiceInput)
  public services!: CreateReservationServiceInput[];

  @IsMongoId()
  public employee!: Ref<User>;

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  public startDateTime?: Date | string;

  @IsOptional()
  @IsMongoId()
  public user?: Ref<User>;

  @IsOptional()
  @ValidateNested()
  @Type(() => ReservationUserInfo)
  public userInfo?: ReservationUserInfo;

  @Validate(UserOrUserInfoConstraint)
  // @ts-ignore - validator guard
  private _xorGuard!: never;
}

/** -------------------- FILTER RESPONSES -------------------- */
export class FilterReservationResponse {
  @ValidateNested({ each: true })
  @Type(() => ReservationType)
  data!: ReservationType[];

  @ValidateNested()
  meta!: FilterMeta;
}

export class FilterReservationResponseList {
  @ValidateNested({ each: true })
  @Type(() => ReservationType)
  data!: ReservationType[];
}

export class FilterSingleReservationResponse {
  @ValidateNested()
  @Type(() => ReservationType)
  data!: ReservationType;
}
