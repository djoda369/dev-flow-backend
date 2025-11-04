import {
  Ref,
  getModelForClass,
  modelOptions,
  prop,
} from '@typegoose/typegoose';
import { Expose, Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { SchemaTypes } from 'mongoose';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';
import { transformMongoId } from 'utils/class-transformers/transformMongoId';

import { User } from './user.model';

/**
 * BookedTime - Model za brzo blokiranje vremena bez kreiranja punog servisa.
 * Koristi se kada se neko pojavi u salonu i treba brzo da se blokira vreme,
 * bez unošenja detalja servisa u sistem.
 *
 * Primer: Klijent dođe u salon za servis koji traje 2 sata (11:00-13:00).
 * Umesto da se unosi cela rezervacija sa servisom, može se brzo blokirati ovo vreme.
 */
@modelOptions({ schemaOptions: { timestamps: true } })
export class BookedTime extends Document {
  /** Početak blokiranog vremena (datetime) */
  @Expose()
  @IsDate()
  @Type(() => Date)
  @prop({ type: Date, required: true, index: true })
  public startDateTime!: Date;

  /** Trajanje blokiranog vremena u minutama */
  @Expose()
  @IsNumber()
  @prop({ required: true, min: 1 })
  public duration!: number;

  /** Kraj blokiranog vremena (datetime) - izračunava se automatski ili se može postaviti ručno */
  @Expose()
  @IsDate()
  @Type(() => Date)
  @prop({ type: Date, required: true, index: true })
  public endDateTime!: Date;

  /**
   * Zaposleni za koga je vreme blokirano.
   * Ako je null, vreme je blokirano za SVE zaposlene.
   */
  @Expose()
  @IsOptional()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({
    type: () => SchemaTypes.ObjectId,
    ref: () => User,
    required: false,
    index: true,
  })
  public employee?: Ref<User>;

  /** Opciona napomena zašto je vreme blokirano */
  @Expose()
  @IsOptional()
  @IsString()
  @prop({ required: false, trim: true })
  public notes?: string;
}

export const BookedTimeModel = getModelForClass(BookedTime);
Container.set(BookedTime.name, BookedTimeModel);
