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

import { Category } from 'api/models/category.modal';
import { Roles } from 'api/models/user.model';
import { CategoryService } from 'api/services/category.service';
import {
  CreateCategoryeBody,
  FilterCategoryeResponse,
  FilterSingleCategoryResponse,
  UpdateCategoryBody,
} from 'api/types/category.types';
import { FilterQueryParams } from 'api/types/filter.types';

@JsonController('/category')
export class CategoryController {
  constructor(private categoryService: CategoryService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Post('/')
  public async createCategory(@Body() body: CreateCategoryeBody) {
    const { name } = body;

    const existingCategory = await this.categoryService.findOne({
      filter: { name },
    });
    if (existingCategory) {
      throw new Error('Category with this name already exists');
    }

    await this.categoryService.create(body);
    return { message: `Category created successfully` };
  }

  @OpenAPI({})
  @Get('/')
  @ResponseSchema(FilterCategoryeResponse)
  public async getCategory(
    @QueryParams() queryParams: FilterQueryParams<Category>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: categories, meta } = await this.categoryService.filter({
      limit,
      page,
      sort: sort,
      filter,
      q,
      populate: ['type'],
    });

    return { data: categories, meta };
  }

  @OpenAPI({})
  @Get('/:id')
  @ResponseSchema(FilterSingleCategoryResponse)
  public async getSingleCategory(@Param('id') id: Ref<Category>) {
    const category = await this.categoryService.findOne({
      filter: {
        _id: id,
      },
      populate: ['type'],
    });

    return { data: category };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/update-category/:id')
  @ResponseSchema(FilterSingleCategoryResponse)
  public async updateCategory(
    @Param('id') id: Ref<Category>,
    @Body() body: UpdateCategoryBody,
  ) {
    const category = await this.categoryService.updateOneById(id, body);
    return { data: category };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Delete('/:id')
  @ResponseSchema(FilterSingleCategoryResponse)
  public async deleteCategory(@Param('id') id: Ref<Category>) {
    // Proveri da li postoje servisi vezani za ovu kategoriju
    const hasServices = await this.categoryService.hasLinkedServices(
      id.toString(),
    );

    if (hasServices) {
      throw new Error(
        'Cannot delete category: There are services linked to this category. Please remove or reassign the services first.',
      );
    }

    await this.categoryService.delete(id);
    return { message: 'Category deleted successfully' };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/update-category-indexes')
  public async updateCategoryIndexes(@Body() body: any[]) {
    await this.categoryService.updateIndexes(body);
    return { message: 'Category indexes updated successfully' };
  }
}
