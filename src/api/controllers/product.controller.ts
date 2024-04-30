import { Ref } from '@typegoose/typegoose';
import { plainToInstance } from 'class-transformer';
import {
  Authorized,
  Body,
  Delete,
  Get,
  JsonController,
  Param,
  Post,
  Put,
  QueryParams,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { Product } from 'api/models/product.model';
import { Roles } from 'api/models/user.model';
import { ProductService } from 'api/services/product.service';
import { FilterQueryParams } from 'api/types/filter.types';
import {
  CreateProductBody,
  FilterProductResponse,
  FilterSingleProductResponse,
  ProductType,
  UpdateProductBody,
} from 'api/types/product.types';

@JsonController('/product')
export class ProductController {
  constructor(private productService: ProductService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Post('/')
  public async createProduct(@Body() body: CreateProductBody) {
    const { name } = body;
    const checkProduct = await this.productService.findOne({
      filter: { name },
    });
    if (checkProduct) throw new Error('Product with this name already exists');

    await this.productService.create({
      ...body,
    });

    return { message: `Product created successfully` };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  // @Authorized(Roles.ADMIN)
  @Get('/')
  @ResponseSchema(FilterProductResponse)
  public async getProducts(
    @QueryParams() queryParams: FilterQueryParams<Product>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: products, meta } = await this.productService.filter({
      limit,
      page,
      sort,
      filter,
      q,
      populate: 'category',
      Model: ProductType,
    });

    return { data: products, meta };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Get('/:id')
  @ResponseSchema(FilterSingleProductResponse)
  public async getSingleproduct(@Param('id') id: Ref<Product>) {
    const product = await this.productService.findOne({
      filter: {
        _id: id,
      },
    });

    return { data: product };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/:id')
  @ResponseSchema(FilterSingleProductResponse)
  public async putproduct(
    @Param('id') id: Ref<Product>,
    @Body() body: UpdateProductBody,
  ) {
    const product = await this.productService.updateOneById(id, {
      ...body,
    });

    return { data: product };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Delete('/:id')
  @ResponseSchema(FilterSingleProductResponse)
  public async deleteproduct(@Param('id') id: Ref<Product>) {
    await this.productService.delete(id);

    return { message: 'product deleted successfully' };
  }
}
