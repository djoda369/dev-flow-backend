import { Expose, Transform } from 'class-transformer';
import { IsDateString, IsMongoId, IsString } from 'class-validator';
import { Types } from 'mongoose';

import { transformMongoId } from 'utils/class-transformers/transformMongoId';

export class Document {
  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  public _id: Types.ObjectId;

  @Expose()
  @IsString()
  public __v: number;
}

export class DocumentWithTimestamps extends Document {
  @Expose()
  @IsDateString()
  public createdAt: Date;

  @Expose()
  @IsDateString()
  public updatedAt: Date;
}
