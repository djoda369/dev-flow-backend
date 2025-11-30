import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { Category } from 'api/models/category.modal';
import { Service } from 'api/models/service.modal';
import { CRUD } from 'utils/models/CRUD';

export class CategoryService extends CRUD<Category> {
  constructor(
    @Inject(Category.name)
    categoryModel: Model<Category>,
    @Inject(Service.name)
    private serviceModel: Model<Service>,
  ) {
    super(Category, categoryModel, {
      // Definišemo polja po kojima će se vršiti pretraga (ako imamo implementirano).
      searchFields: [
        'name',
        'nameTranslations.en',
        'nameTranslations.de',
        'description',
        'descriptionTranslations.en',
        'descriptionTranslations.de',
      ],
    });
  }

  /**
   * Ažurira indekse kategorija
   * @param categories - niz objekata sa id i index poljima
   */
  public async updateIndexes(categories: any[]): Promise<void> {
    const updatePromises = categories.map(({ _id, index }) => {
      return this.model.updateOne({ _id }, { index });
    });

    await Promise.all(updatePromises);

    // Proverimo da li su se ažurirali
    for (const { id } of categories) {
      await this.model.findById(id);
    }
  }

  /**
   * Proverava da li postoje servisi vezani za kategoriju
   */
  public async hasLinkedServices(categoryId: string): Promise<boolean> {
    const count = await this.serviceModel.countDocuments({
      category: categoryId,
    });
    return count > 0;
  }
}
