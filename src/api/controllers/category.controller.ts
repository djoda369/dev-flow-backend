import { plainToInstance } from 'class-transformer';
import {
  Authorized,
  Get,
  JsonController,
  QueryParams,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { Product } from 'api/models/product.model';
import { Roles } from 'api/models/user.model';
import { CategoryService } from 'api/services/category.service';
import { FilterQueryParams } from 'api/types/filter.types';
import { FilterProductResponse } from 'api/types/product.types';

@JsonController('/category')
export class CategoryController {
  constructor(private categoryService: CategoryService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Get('/')
  @ResponseSchema(FilterProductResponse)
  public async getProducts(
    @QueryParams() queryParams: FilterQueryParams<Product>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: products, meta } = await this.categoryService.filter({
      limit,
      page,
      sort,
      filter,
      q,
    });

    return { data: products, meta };
  }
}
