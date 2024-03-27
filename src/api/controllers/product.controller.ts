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

  // @Put('/set-password/:id')
  // @ResponseSchema(FilterSingleproductResponse)
  // public async setproductPassword(
  //   @Param('id') id: Ref<product>,
  //   @Body() body: SetproductPasswordBody,
  // ) {
  //   const { password } = body;
  //   const hashedPassword = await bcrypt.hash(password, 12);
  //   await this.productService.updateOneById(id, {
  //     password: hashedPassword,
  //     active: true,
  //   });

  //   return { message: 'Password set successfully' };
  // }

  //   @Post('/login')
  //   @ResponseSchema(LoginproductResponse)
  //   public async login(@Body() body: LoginproductBody) {
  //     const { email, password } = body;

  //     const { token } = await this.productService.login(email, password);

  //     return {
  //       token,
  //     };
  //   }

  //   @Put('/status/:id')
  //   @ResponseSchema(null)
  //   public async putproductStatus(
  //     @Body() body: PutProductStatus,
  //     @Param('id') id: Ref<Product>,
  //   ) {
  //     const { active } = body;

  //     await this.productService.updateOneById(id, {
  //       active,
  //     });

  //     return { message: 'product updated successfully' };
  //   }

  // @Post('/forgot-password')
  // @ResponseSchema(null)
  // public async postForgotPassword(@Body() body: PostForgotPassword) {
  //   const { email } = body;
  //   const product = await this.productService.findOne({ filter: { email } });
  //   if (!product) throw new Error('product with email does not exists');
  //   await this.mailService.sendForgotPasswordEmail(email, product._id);

  //   return {};
  // }
}
