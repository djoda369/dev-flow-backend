import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { Order } from 'api/models/orders.model';
import { CRUD } from 'utils/models/CRUD';

export class OrderService extends CRUD<Order> {
  constructor(
    @Inject(Order.name)
    productModel: Model<Order>,
  ) {
    super(Order, productModel, {
      searchFields: [
        'FirstName',
        'LastName',
        'Email',
        'City',
        'Street',
        'completed',
      ],
    });
  }
}
