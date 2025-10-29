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

import { Service } from 'api/models/service.modal';
import { Roles } from 'api/models/user.model';
import { ServiceService } from 'api/services/service.service';
import { FilterQueryParams } from 'api/types/filter.types';
import {
  CreateServiceBody,
  FilterServiceResponse,
  FilterSingleServiceResponse,
  ServiceType,
  UpdateServiceBody,
} from 'api/types/service.types';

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

  @OpenAPI({})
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
      sort: sort || 'index', // Default sort po index-u (ascending)
      filter,
      q,
      populate: [
        {
          path: 'category',
          populate: {
            path: 'type',
          },
        },
      ],
      Model: ServiceType,
    });

    return { data: services, meta };
  }

  @OpenAPI({})
  @Get('/:id')
  @ResponseSchema(FilterSingleServiceResponse)
  public async getSingleService(@Param('id') id: Ref<Service>) {
    const service = await this.serviceService.findOneById<ServiceType>(id, {
      populate: [
        {
          path: 'category',
          populate: {
            path: 'type',
          },
        },
      ],
      Model: ServiceType,
    });

    return { data: service };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/update-service-indexes')
  public async updateServiceIndexes(@Body() body: any[]) {
    await this.serviceService.updateIndexes(body);
    return { message: 'Service indexes updated successfully' };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/update-service/:id')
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
