// no imports from class-transformer needed here
import {
  Authorized,
  Body,
  Delete,
  Get,
  JsonController,
  Param,
  Post,
  Put,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { Roles } from 'api/models/user.model';
import { WorkingHoursService } from 'api/services/working-hours.service';
import {
  FilterSingleWorkingHoursResponse,
  PostExceptionBody,
  PutExceptionBody,
  PutWorkingHoursBody,
} from 'api/types/working-hours.types';

@JsonController('/working-hours')
export class WorkingHoursController {
  constructor(private service: WorkingHoursService) {}

  @OpenAPI({})
  @ResponseSchema(FilterSingleWorkingHoursResponse)
  @Get('/')
  public async getCurrent() {
    const data = await this.service.getOrCreate();
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleWorkingHoursResponse)
  @Put('/')
  public async putWorkingHours(@Body() body: PutWorkingHoursBody) {
    const current = await this.service.getOrCreate();
    await this.service.updateOneById(current._id, {
      week: body.week as any,
      exceptions: body.exceptions ?? current.exceptions,
    });
    const data = await this.service.findOneById(current._id);
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleWorkingHoursResponse)
  @Post('/exception')
  public async addException(@Body() body: PostExceptionBody) {
    const current = await this.service.getOrCreate();
    await this.service.updateOneById(current._id, {
      exceptions: [...(current.exceptions || []), body.exception as any],
    });
    const data = await this.service.findOneById(current._id);
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleWorkingHoursResponse)
  @Put('/exception/:date')
  public async upsertException(
    @Param('date') date: string,
    @Body() body: PutExceptionBody,
  ) {
    const targetDate = new Date(date);
    const current = await this.service.getOrCreate();
    const others = (current.exceptions || []).filter(
      (e) => new Date(e.date).toDateString() !== targetDate.toDateString(),
    );
    await this.service.updateOneById(current._id, {
      exceptions: [...others, body.exception as any],
    });
    const data = await this.service.findOneById(current._id);
    return { data };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @ResponseSchema(FilterSingleWorkingHoursResponse)
  @Delete('/exception/:date')
  public async deleteException(@Param('date') date: string) {
    const targetDate = new Date(date);
    const current = await this.service.getOrCreate();
    await this.service.updateOneById(current._id, {
      exceptions: (current.exceptions || []).filter(
        (e) => new Date(e.date).toDateString() !== targetDate.toDateString(),
      ) as any,
    });
    const data = await this.service.findOneById(current._id);
    return { data };
  }
}
