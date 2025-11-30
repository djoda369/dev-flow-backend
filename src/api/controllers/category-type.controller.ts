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

import { CategoryType } from 'api/models/category-type.model';
import { Roles } from 'api/models/user.model';
import { CategoryTypeService } from 'api/services/category-type.service';
import {
  CreateCategoryTypeBody,
  FilterCategoryTypeResponse,
  FilterSingleCategoryTypeResponse,
  UpdateCategoryTypeBody,
} from 'api/types/category-type.types';
import { FilterQueryParams } from 'api/types/filter.types';

@JsonController('/category-type')
export class CategoryTypeController {
  constructor(private categoryTypeService: CategoryTypeService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Post('/')
  public async createCategoryType(@Body() body: CreateCategoryTypeBody) {
    const { name } = body;

    const existingCategoryType = await this.categoryTypeService.findOne({
      filter: { name },
    });
    if (existingCategoryType) {
      throw new Error('Category type with this name already exists');
    }

    await this.categoryTypeService.create(body);
    return { message: `Category type created successfully` };
  }

  @OpenAPI({})
  @Get('/')
  @ResponseSchema(FilterCategoryTypeResponse)
  public async getCategoryTypes(
    @QueryParams() queryParams: FilterQueryParams<CategoryType>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: categoryTypes, meta } = await this.categoryTypeService.filter(
      {
        limit,
        page,
        sort,
        filter,
        q,
      },
    );

    return { data: categoryTypes, meta };
  }

  @OpenAPI({})
  @Get('/:id')
  @ResponseSchema(FilterSingleCategoryTypeResponse)
  public async getSingleCategoryType(@Param('id') id: Ref<CategoryType>) {
    const categoryType = await this.categoryTypeService.findOne({
      filter: {
        _id: id,
      },
    });

    return { data: categoryType };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/:id')
  @ResponseSchema(FilterSingleCategoryTypeResponse)
  public async updateCategoryType(
    @Param('id') id: Ref<CategoryType>,
    @Body() body: UpdateCategoryTypeBody,
  ) {
    const categoryType = await this.categoryTypeService.updateOneById(id, body);
    return { data: categoryType };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Delete('/:id')
  @ResponseSchema(FilterSingleCategoryTypeResponse)
  public async deleteCategoryType(@Param('id') id: Ref<CategoryType>) {
    // Proveri da li postoje kategorije vezane za ovaj category type
    const hasCategories = await this.categoryTypeService.hasLinkedCategories(
      id.toString(),
    );

    if (hasCategories) {
      throw new Error(
        'Cannot delete category type: There are categories linked to this category type. Please remove or reassign the categories first.',
      );
    }

    await this.categoryTypeService.delete(id);
    return { message: 'Category type deleted successfully' };
  }
}
