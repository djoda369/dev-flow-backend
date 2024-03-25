import { Ref } from '@typegoose/typegoose';
import { ClassConstructor, plainToInstance } from 'class-transformer';
import {
  AggregateOptions,
  FilterQuery,
  Model,
  PipelineStage,
  QueryOptions,
  UpdateQuery,
} from 'mongoose';

import { FilterQueryParams } from 'api/types/filter.types';
import { modelFilter } from 'utils/filter';

type CRUDOptions = {
  searchFields?: string[];
};
export abstract class CRUD<T> {
  Class: ClassConstructor<T>;
  model: Model<T>;
  options: CRUDOptions;

  constructor(
    Class: ClassConstructor<T>,
    model: Model<T>,
    options?: CRUDOptions,
  ) {
    this.Class = Class;
    this.model = model;
    this.options = {
      searchFields: options?.searchFields || [],
    };
  }

  public async aggregate(
    pipeline: PipelineStage[],
    options?: AggregateOptions,
  ) {
    return this.model.aggregate(pipeline, options);
  }

  public async filter(filter: FilterQueryParams<T>) {
    return modelFilter({
      modelClass: this.Class,
      model: this.model,
      query: filter,
      searchFields: this.options.searchFields,
    });
  }

  public async find<V = T>({
    filter = {},
    populate,
    //@ts-expect-error
    Model = this.Class,
    select,
  }: {
    filter?: FilterQuery<T>;
    populate?: any;
    Model?: ClassConstructor<V>;
    select?: string[];
  }): Promise<V[]> {
    const query = this.model.find(filter).lean();
    if (populate) query.populate(populate);
    if (select) query.select(select);

    const entities = await query;
    return plainToInstance(Model, entities);
  }

  public async findOne<V = T>({
    filter,
    populate,
    sort,
    //@ts-expect-error
    Model = this.Class,
  }: {
    filter: FilterQuery<T>;
    populate?: any;
    sort?: any;
    Model?: ClassConstructor<V>;
  }) {
    const query = this.model.findOne(filter).lean();
    if (populate) query.populate(populate);
    if (sort) query.sort(sort);

    const entity = await query;
    return plainToInstance(Model, entity);
  }

  public async findOneById<V = T>(
    id: Ref<T>,
    options?: { populate?: any; Model?: ClassConstructor<V> },
  ) {
    const query = this.model.findById(id).lean();
    if (options?.populate) query.populate(options.populate);
    const Model = options?.Model || this.Class;

    const entity = await query;
    // @ts-expect-error
    return plainToInstance(Model, entity) as V;
  }

  public distinct(field: keyof T) {
    return this.model.distinct(field.toString()).lean();
  }

  public async count(filter: FilterQuery<T>) {
    return this.model.count(filter).lean();
  }

  public async create(c: Partial<T>): Promise<Ref<T>> {
    const { _id } = await this.model.create(c);
    return _id as Ref<T>;
  }

  public async updateOne(
    filter: FilterQuery<T>,
    u: UpdateQuery<T>,
    options?: QueryOptions<T>,
  ) {
    await this.model.findOneAndUpdate(filter, u, options);
  }

  public async updateOneById(id: Ref<T>, u: UpdateQuery<T> | Partial<T>) {
    await this.model.findByIdAndUpdate(id, u);
  }

  public async updateMany(
    filter: FilterQuery<T>,
    u: UpdateQuery<T> | Partial<T>,
  ) {
    await this.model.updateMany(filter, u);
  }

  public async delete(id: Ref<T>) {
    await this.model.findByIdAndDelete(id);
  }

  public async findOneAndRemove(filter: FilterQuery<T>) {
    await this.model.findOneAndRemove(filter);
  }

  public async deleteMany(filter: FilterQuery<T>) {
    await this.model.deleteMany(filter);
  }
}
