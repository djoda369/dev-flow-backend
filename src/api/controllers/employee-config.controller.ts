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

import { EmployeeConfig } from 'api/models/employee-config.model';
import { Roles } from 'api/models/user.model';
import { EmployeeConfigService } from 'api/services/employee-config.service';
import {
  AddEmployeeExceptionBody,
  CreateEmployeeConfigBody,
  EmployeeConfigType,
  FilterEmployeeConfigResponse,
  FilterSingleEmployeeConfigResponse,
  UpdateEmployeeConfigBody,
  UpdateEmployeeExceptionBody,
} from 'api/types/employee-config.types';
import { FilterQueryParams } from 'api/types/filter.types';

@JsonController('/employee-config')
export class EmployeeConfigController {
  constructor(private service: EmployeeConfigService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleEmployeeConfigResponse)
  @Post('/')
  public async createEmployeeConfig(@Body() body: CreateEmployeeConfigBody) {
    const data = await this.service.createForEmployee(
      body.employeeId,
      body.weeklySchedule,
      body.dateExceptions,
      body.followsSalonHours,
    );
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Object.values(Roles))
  @ResponseSchema(FilterSingleEmployeeConfigResponse)
  @Get('/employee/:employeeId')
  public async getByEmployeeId(@Param('employeeId') employeeId: string) {
    const data = await this.service.getByEmployeeId(employeeId);
    if (!data) {
      throw new Error('Employee config not found');
    }
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Object.values(Roles))
  @ResponseSchema(FilterEmployeeConfigResponse)
  @Get('/')
  public async getAllEmployeeConfigs(
    @QueryParams() queryParams: FilterQueryParams<EmployeeConfig>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data, meta } = await this.service.filter({
      limit,
      page,
      sort,
      filter,
      q,
      populate: 'employee',
      Model: EmployeeConfigType,
    });

    return { data, meta };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleEmployeeConfigResponse)
  @Put('/employee/:employeeId')
  public async updateEmployeeConfig(
    @Param('employeeId') employeeId: string,
    @Body() body: UpdateEmployeeConfigBody,
  ) {
    const current = await this.service.getByEmployeeId(employeeId);

    if (!current) {
      throw new Error('Employee config not found');
    }

    const updates: any = {};
    if (body.weeklySchedule) updates.weeklySchedule = body.weeklySchedule;
    if (body.dateExceptions) updates.dateExceptions = body.dateExceptions;
    if (body.followsSalonHours !== undefined)
      updates.followsSalonHours = body.followsSalonHours;
    if (body.employeeColor !== undefined)
      updates.employeeColor = body.employeeColor;
    if (body.employeeColorForBlockedTime !== undefined)
      updates.employeeColorForBlockedTime = body.employeeColorForBlockedTime;

    await this.service.updateOneById(current._id, updates);
    const data = await this.service.findOneById(current._id);
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleEmployeeConfigResponse)
  @Post('/employee/:employeeId/exception')
  public async addDateException(
    @Param('employeeId') employeeId: string,
    @Body() body: AddEmployeeExceptionBody,
  ) {
    console.log(body);
    console.log(employeeId);

    const data = await this.service.addDateException(
      employeeId,
      body.exception,
    );
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleEmployeeConfigResponse)
  @Put('/employee/:employeeId/exception/:date')
  public async updateDateException(
    @Param('employeeId') employeeId: string,
    @Param('date') date: string,
    @Body() body: UpdateEmployeeExceptionBody,
  ) {
    const data = await this.service.updateDateException(
      employeeId,
      date,
      body.exception,
    );
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleEmployeeConfigResponse)
  @Delete('/employee/:employeeId/exception/:date')
  public async removeDateException(
    @Param('employeeId') employeeId: string,
    @Param('date') date: string,
  ) {
    const data = await this.service.removeDateException(employeeId, date);
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleEmployeeConfigResponse)
  @Put('/employee/:employeeId/schedule')
  public async updateSchedule(
    @Param('employeeId') employeeId: string,
    @Body() body: { weeklySchedule: any[] },
  ) {
    const data = await this.service.updateSchedule(
      employeeId,
      body.weeklySchedule,
    );
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Delete('/employee/:employeeId')
  public async deleteEmployeeConfig(@Param('employeeId') employeeId: string) {
    const config = await this.service.getByEmployeeId(employeeId);
    if (!config) {
      throw new Error('Employee config not found');
    }
    await this.service.delete(config._id);
    return { message: 'Employee config deleted successfully' };
  }
}
