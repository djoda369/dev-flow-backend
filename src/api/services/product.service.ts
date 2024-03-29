import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { Product } from 'api/models/product.model';
import { CRUD } from 'utils/models/CRUD';

export class ProductService extends CRUD<Product> {
  constructor(
    @Inject(Product.name)
    productModel: Model<Product>,
  ) {
    super(Product, productModel, {
      searchFields: ['name'],
    });
  }
}
