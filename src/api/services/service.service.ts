import { Service } from 'api/models/service.modal';
import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { CRUD } from 'utils/models/CRUD';

export class ServiceService extends CRUD<Service> {
  constructor(
    @Inject(Service.name)
    serviceModel: Model<Service>,
  ) {
    super(Service, serviceModel, {
      // Definišemo polja po kojima će se vršiti pretraga (ako imamo implementirano).
      searchFields: ['name'],
    });
  }
}
