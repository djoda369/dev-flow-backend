import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { Service } from 'api/models/service.modal';
import { CRUD } from 'utils/models/CRUD';

export class ServiceService extends CRUD<Service> {
  constructor(
    @Inject(Service.name)
    serviceModel: Model<Service>,
  ) {
    super(Service, serviceModel, {
      // Definišemo polja po kojima će se vršiti pretraga (ako imamo implementirano).
      searchFields: [
        'name',
        'nameTranslations.en',
        'nameTranslations.de',
        'description',
        'descriptionTranslations.en',
        'descriptionTranslations.de',
        'variants.title',
        'variants.titleTranslations.en',
        'variants.titleTranslations.de',
      ],
    });
  }

  /**
   * Ažurira indekse servisa
   * @param services - niz objekata sa _id i index poljima
   */
  public async updateIndexes(services: any[]): Promise<void> {
    const updatePromises = services.map(({ _id, index }) => {
      return this.model.updateOne({ _id }, { index });
    });

    await Promise.all(updatePromises);

    // Proverimo da li su se ažurirali
    for (const { id } of services) {
      await this.model.findById(id);
    }
  }
}
