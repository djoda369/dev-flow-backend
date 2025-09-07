import { OmitType } from '@nestjs/swagger';
import { Ref } from '@typegoose/typegoose';
import { Type } from 'class-transformer';
import { IsMongoId, ValidateNested } from 'class-validator';

import { Reservation } from 'api/models/reservation.modal';
import { Service } from 'api/models/service.modal';
import { FilterMeta } from './filter.types';

// Create – pri kreiranju rezervacije izostavljamo MongoDB internu verziju (__v) i _id,
// a za referencu na servis koristimo dekorator koji proverava da je ispravan MongoID.
export class CreateReservationBody extends OmitType(Reservation, [
  '__v',
  '_id',
]) {
  @IsMongoId()
  public service: Ref<Service>;
}

// ReservationType – tip koji se koristi za prikazivanje podataka o rezervaciji.
// Ovde izostavljamo __v i servis (koji ćemo kasnije dodatno transformisati)
export class ReservationType extends OmitType(Reservation, ['__v', 'service']) {
  @ValidateNested()
  @Type(() => Service)
  service: Service;
}

// Update – pri ažuriranju rezervacije, takođe isključujemo __v i _id,
// a servis se validira kao MongoID.
export class UpdateReservationBody extends OmitType(Reservation, [
  '__v',
  '_id',
]) {
  @IsMongoId()
  public service: Ref<Service>;
}

// Filter odgovori – struktura odgovora prilikom filtriranja rezervacija.
export class FilterReservationResponse {
  @ValidateNested({ each: true })
  @Type(() => ReservationType)
  data: ReservationType[];

  @ValidateNested()
  meta: FilterMeta;
}

export class FilterReservationResponseList {
  @ValidateNested({ each: true })
  @Type(() => ReservationType)
  data: ReservationType[];
}

export class FilterSingleReservationResponse {
  @ValidateNested()
  @Type(() => ReservationType)
  data: ReservationType;
}
