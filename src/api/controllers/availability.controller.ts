import { Ref } from '@typegoose/typegoose';
import { plainToInstance } from 'class-transformer';
import jwt from 'jsonwebtoken';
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
  Req,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { Availability } from 'api/models/availability.model';
import { Roles } from 'api/models/user.model';
import { AvailabilityService } from 'api/services/availability.service';
import {
  AvailabilityType,
  CreateAvailabilityBody,
  FilterAvailabilityResponse,
  FilterSingleAvailabilityResponse,
  UpdateAvailabilityBody,
  UpdateAvailabilityCompletedStatus,
} from 'api/types/availability.types';
import { FilterQueryParams } from 'api/types/filter.types';

@JsonController('/availability')
export class AvailabilityController {
  constructor(private availabilityService: AvailabilityService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @ResponseSchema(FilterSingleAvailabilityResponse)
  @Post('/')
  public async createavailability(
    @Req() req,
    @Body() body: CreateAvailabilityBody,
  ) {
    const authorization = req.header('authorization');
    console.log(authorization);
    if (authorization && authorization.split(' ')[0] === 'Bearer') {
      const authorization = req.header('authorization').split(' ')[1];
      const decoded: any = jwt.decode(authorization);

      const { id } = decoded as { id: string };
      console.log(id);
      await this.availabilityService.create({
        ...body,
      });
    } else {
      console.log('else');
      await this.availabilityService.create({
        ...body,
      });
    }

    return { message: `Availability created successfully` };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Get('/')
  @ResponseSchema(FilterAvailabilityResponse)
  public async getavailabilitys(
    @QueryParams() queryParams: FilterQueryParams<Availability>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: products, meta } = await this.availabilityService.filter({
      limit,
      page,
      sort,
      filter,
      q,
      populate: 'product',
      Model: AvailabilityType,
    });

    return { data: products, meta };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  // @Authorized(Roles.ADMIN)
  @Get('/:id')
  @ResponseSchema(FilterSingleAvailabilityResponse)
  public async getSingleavailability(@Param('id') id: Ref<Availability>) {
    const availability = await this.availabilityService.findOne({
      filter: {
        _id: id,
      },
    });

    return { data: availability };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/:id')
  @ResponseSchema(FilterSingleAvailabilityResponse)
  public async putavailability(
    @Param('id') id: Ref<Availability>,
    @Body() body: UpdateAvailabilityBody,
  ) {
    const availability = await this.availabilityService.updateOneById(id, {
      ...body,
    });

    return { data: availability };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Delete('/:id')
  @ResponseSchema(FilterSingleAvailabilityResponse)
  public async deleteavailability(@Param('id') id: Ref<Availability>) {
    await this.availabilityService.delete(id);

    return { message: 'availability deleted successfully' };
  }

  @Put('/status/:id')
  @ResponseSchema(null)
  public async putUserStatus(
    @Body() body: UpdateAvailabilityCompletedStatus,
    @Param('id') id: Ref<Availability>,
  ) {
    const { completed } = body;

    await this.availabilityService.updateOneById(id, {
      completed,
    });

    return { message: 'availability updated successfully' };
  }
}
