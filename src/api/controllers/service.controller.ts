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

import { Roles } from 'api/models/user.model'; // ako želiš da ograničiš pristup ADMIN roli
import { FilterQueryParams } from 'api/types/filter.types';
import { ServiceService } from 'api/services/service.service';
import {
  CreateServiceBody,
  FilterServiceResponse,
  FilterSingleServiceResponse,
  UpdateServiceBody,
} from 'api/types/service.types';
import { Service } from 'api/models/service.modal';

@JsonController('/service')
export class ServiceController {
  constructor(private serviceService: ServiceService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Post('/')
  public async createService(@Body() body: CreateServiceBody) {
    const { name } = body;
    // Proveravamo da li već postoji Service sa istim imenom
    const existingService = await this.serviceService.findOne({
      filter: { name },
    });
    if (existingService) {
      throw new Error('Service with this name already exists');
    }

    await this.serviceService.create(body);
    return { message: `Service created successfully` };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Get('/')
  @ResponseSchema(FilterServiceResponse)
  public async getServices(
    @QueryParams() queryParams: FilterQueryParams<Service>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: services, meta } = await this.serviceService.filter({
      limit,
      page,
      sort,
      filter,
      q,
    });

    return { data: services, meta };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Get('/:id')
  @ResponseSchema(FilterSingleServiceResponse)
  public async getSingleService(@Param('id') id: Ref<Service>) {
    const service = await this.serviceService.findOne({
      filter: {
        _id: id,
      },
    });

    return { data: service };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/:id')
  @ResponseSchema(FilterSingleServiceResponse)
  public async updateService(
    @Param('id') id: Ref<Service>,
    @Body() body: UpdateServiceBody,
  ) {
    const service = await this.serviceService.updateOneById(id, body);
    return { data: service };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Delete('/:id')
  @ResponseSchema(FilterSingleServiceResponse)
  public async deleteService(@Param('id') id: Ref<Service>) {
    await this.serviceService.delete(id);
    return { message: 'Service deleted successfully' };
  }
}
