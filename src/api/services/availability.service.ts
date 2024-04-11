import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { Availability } from 'api/models/availability.model';
import { CRUD } from 'utils/models/CRUD';

export class AvailabilityService extends CRUD<Availability> {
  constructor(
    @Inject(Availability.name)
    productModel: Model<Availability>,
  ) {
    super(Availability, productModel, {
      searchFields: ['FirstName', 'LastName', 'Email', 'date'],
    });
  }
}
