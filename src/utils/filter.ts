import { plainToInstance } from 'class-transformer';
import { FilterQuery, Model } from 'mongoose';

import { FilterMeta, FilterQueryParams } from 'api/types/filter.types';

type Filter<T, V> = {
  modelClass: T;
  model: Model<V>;
  searchFields: string[];
  query: FilterQueryParams<T>;
};

export async function modelFilter<T, V>({
  modelClass,
  model,
  searchFields,
  query,
}: Filter<T, V>): Promise<{
  data: V[];
  meta: FilterMeta;
}> {
  const {
    limit,
    page,
    sort: sortString,
    filter: filterString,
    q,
    populate,
    defaultFilter,
    Model,
  } = query;

  let sort;
  const find: FilterQuery<any> = {
    ...(defaultFilter ?? {}),
  };

  // Search Algorithm
  if (q) {
    const qWords = q.split(' ');
    find['$and'] = [
      ...qWords.map((word) => {
        return {
          $or: [
            ...searchFields.map((field) => ({
              [field]: new RegExp(word, 'i'),
            })),
          ],
        };
      }),
    ];
  }

  if (filterString) {
    const filters = filterString.split(';');

    filters.forEach((filter) => {
      const [key, operator, value] = filter.split('::');

      const toParse = ['true', 'false', 'null', 'undefined', '[]', '{}'];
      let parsedValue = value;
      if (toParse.includes(parsedValue)) {
        parsedValue = JSON.parse(parsedValue);
      }

      switch (operator) {
        case 'eq':
          find[key] = { ...(find[key] ?? {}), $eq: parsedValue };
          break;
        case 'neq':
          find[key] = { ...(find[key] ?? {}), $ne: parsedValue };
          break;
        case 'exists':
          find[key] = {
            ...(find[key] ?? {}),
            $exists: parsedValue,
          };
          break;
        case 'gt':
          find[key] = { ...(find[key] ?? {}), $gt: parsedValue };
          break;
        case 'gte':
          find[key] = { ...(find[key] ?? {}), $gte: parsedValue };
          break;
        case 'lt':
          find[key] = { ...(find[key] ?? {}), $lt: parsedValue };
          break;
        case 'lte':
          find[key] = { ...(find[key] ?? {}), $lte: parsedValue };
          break;
        case 'in':
          find[key] = {
            ...(find[key] ?? {}),
            $in: [...parsedValue.split(',')],
          };
          break;
        case 'nin':
          find[key] = { ...(find[key] ?? {}), $nin: parsedValue };
          break;
        case 'eq/ls':
          // eslint-disable-next-line no-case-declarations
          const [startValue, endValue] = parsedValue.split('/');
          find[key] = {
            ...(find[key] ?? {}),
            $gt: startValue,
            $lt: endValue,
          };
          break;
        default:
          break;
      }
    });
  }

  if (sortString) {
    sort = sortString;
  }

  // Create search model
  const searchModel = model.find(find).allowDiskUse(true).lean();
  if (populate) {
    searchModel.populate(populate);
  }
  if (limit !== -1) {
    searchModel.limit(limit).skip((page - 1) * limit);
  }
  if (sort) {
    searchModel.sort(sort);
  }

  const data = await searchModel;

  const totalResults = await model.countDocuments(find);
  const meta: FilterMeta = {
    pagination: {
      currentPage: page,
      pageSize: limit,
      totalPages: Math.ceil(totalResults / limit),
      totalResults,
    },
  };

  //@ts-expect-error
  modelClass = Model ?? modelClass;
  //@ts-expect-error
  return { data: plainToInstance(modelClass, data), meta };
}
