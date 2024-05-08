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

import { Order } from 'api/models/orders.model';
import { Roles } from 'api/models/user.model';
import { OrderService } from 'api/services/order.service';
import { FilterQueryParams } from 'api/types/filter.types';
import {
  CreateOrderBody,
  FilterOrderResponse,
  FilterSingleOrderResponse,
  OrderType,
  UpdateOrderBody,
  UpdateOrderCompletedStatus,
} from 'api/types/order.types';

@JsonController('/orders')
export class OrderController {
  constructor(private orderService: OrderService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  //   @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleOrderResponse)
  @Post('/')
  public async createOrder(@Body() body: CreateOrderBody) {
    await this.orderService.create({
      ...body,
    });

    return { message: `Order created successfully` };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Get('/')
  @ResponseSchema(FilterOrderResponse)
  public async getOrders(@QueryParams() queryParams: FilterQueryParams<Order>) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: products, meta } = await this.orderService.filter({
      limit,
      page,
      sort,
      filter,
      q,
      populate: 'productWithMesurments.product',
      Model: OrderType,
    });

    return { data: products, meta };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Get('/:id')
  @ResponseSchema(FilterSingleOrderResponse)
  public async getSingleOrder(@Param('id') id: Ref<Order>) {
    const order = await this.orderService.findOne({
      filter: {
        _id: id,
      },
    });

    return { data: order };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/:id')
  @ResponseSchema(FilterSingleOrderResponse)
  public async putOrder(
    @Param('id') id: Ref<Order>,
    @Body() body: UpdateOrderBody,
  ) {
    const order = await this.orderService.updateOneById(id, {
      ...body,
    });

    return { data: order };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Delete('/:id')
  @ResponseSchema(FilterSingleOrderResponse)
  public async deleteOrder(@Param('id') id: Ref<Order>) {
    await this.orderService.delete(id);

    return { message: 'Order deleted successfully' };
  }

  @Put('/status/:id')
  @ResponseSchema(null)
  public async putUserStatus(
    @Body() body: UpdateOrderCompletedStatus,
    @Param('id') id: Ref<Order>,
  ) {
    const { completed } = body;

    await this.orderService.updateOneById(id, {
      completed,
    });

    return { message: 'Order updated successfully' };
  }
}
