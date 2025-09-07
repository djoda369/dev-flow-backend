import { Ref } from '@typegoose/typegoose';
import { WorkingHoursConfig } from 'api/models/workingHoursConfig.model';
import { WorkingHoursConfigService } from 'api/services/workingHoursConfig.service';
import { FilterQueryParams } from 'api/types/filter.types';
import {
  CreateWorkingHoursConfigBody,
  FilterSingleWorkingHoursConfigResponse,
  FilterWorkingHoursConfigResponse,
  UpdateWorkingHoursConfigBody,
} from 'api/types/workingHoursConfig.types';
import { plainToInstance } from 'class-transformer';
import {
  Body,
  Get,
  JsonController,
  Param,
  Post,
  Put,
  QueryParams,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

@JsonController('/workingHoursConfig')
export class WorkingHoursConfigController {
  constructor(private workingHoursConfigService: WorkingHoursConfigService) {}

  @OpenAPI({ summary: 'Create a Working Hours Config' })
  @Post('/')
  public async createWorkingHoursConfig(
    @Body() body: CreateWorkingHoursConfigBody,
  ) {
    await this.workingHoursConfigService.create(body);
    return { message: 'Working Hours Config created successfully' };
  }

  @OpenAPI({ summary: 'Get all Working Hours Config' })
  @Get('/')
  @ResponseSchema(FilterWorkingHoursConfigResponse)
  public async getWorkingHours(
    @QueryParams() queryParams: FilterQueryParams<WorkingHoursConfig>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );

    const { data: workingHours, meta } =
      await this.workingHoursConfigService.filter({
        limit,
        page,
        sort,
        filter,
        q,
      });

    return { data: workingHours, meta };
  }

  @OpenAPI({ summary: 'Get a single Working Hours Config' })
  @Get('/:id')
  @ResponseSchema(FilterSingleWorkingHoursConfigResponse)
  public async getSingleWorkingHoursConfig(
    @Param('id') id: Ref<WorkingHoursConfig>,
  ) {
    const workingHoursItem = await this.workingHoursConfigService.findOne({
      filter: { _id: id },
    });
    return { data: workingHoursItem };
  }

  @OpenAPI({ summary: 'Update Working Hours Config' })
  @Put('/:id')
  @ResponseSchema(FilterSingleWorkingHoursConfigResponse)
  public async updateWorkingHoursConfig(
    @Param('id') id: Ref<WorkingHoursConfig>,
    @Body() body: UpdateWorkingHoursConfigBody,
  ) {
    const updatedWorkingHours =
      await this.workingHoursConfigService.updateOneById(id, body);
    return { data: updatedWorkingHours };
  }
}
