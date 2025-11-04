import { Ref } from '@typegoose/typegoose';
import { plainToInstance } from 'class-transformer';
import {
  Body,
  Delete,
  Get,
  JsonController,
  Param,
  Post,
  Put,
  QueryParam,
  QueryParams,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { BookedTime } from 'api/models/booked-time.model';
import { User } from 'api/models/user.model';
import { BookedTimeService } from 'api/services/booked-time.service';
import {
  BookedTimeType,
  CreateBookedTimeBody,
  FilterBookedTimeResponse,
  FilterSingleBookedTimeResponse,
  UpdateBookedTimeBody,
} from 'api/types/booked-time.types';
import { FilterQueryParams } from 'api/types/filter.types';

@JsonController('/booked-time')
export class BookedTimeController {
  constructor(private bookedTimeService: BookedTimeService) {}

  /**
   * Kreira novi BookedTime zapis za brzo blokiranje vremena.
   */
  @OpenAPI({ summary: 'Create a new booked time' })
  @Post('/')
  @ResponseSchema(FilterSingleBookedTimeResponse)
  public async createBookedTime(@Body() body: CreateBookedTimeBody) {
    const bookedTime =
      await this.bookedTimeService.createBookedTimeWithValidation({
        startDateTime: body.startDateTime,
        duration: body.duration,
        employee: body.employee,
        notes: body.notes,
      });

    const bookedTimeId = bookedTime._id;

    return {
      message: 'BookedTime created successfully',
      bookedTimeId: bookedTimeId,
      data: bookedTime,
    };
  }

  /**
   * Dohvata sve BookedTime zapise sa opcijama filtera i paginacije.
   */
  @OpenAPI({ summary: 'Get all booked times' })
  @Get('/')
  @ResponseSchema(FilterBookedTimeResponse)
  public async getBookedTimes(
    @QueryParams() queryParams: FilterQueryParams<BookedTime>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: bookedTimes, meta } = await this.bookedTimeService.filter({
      limit,
      page,
      sort,
      filter,
      q,
      populate: 'employee',
      Model: BookedTimeType,
    });

    // Transform dates to local timezone
    const transformedBookedTimes = bookedTimes.map((bookedTime: any) =>
      this.bookedTimeService.transformBookedTimeDates(bookedTime),
    );

    return { data: transformedBookedTimes, meta };
  }

  /**
   * Dohvata SVE BookedTime zapise (bez filtriranja po zaposlenom).
   * Query parametri:
   * - startDate (opciono): početni datum za filtriranje (format: YYYY-MM-DD)
   * - endDate (opciono): krajnji datum za filtriranje (format: YYYY-MM-DD)
   */
  @OpenAPI({
    summary: 'Get all booked times',
  })
  @Get('/employee')
  @ResponseSchema(FilterBookedTimeResponse)
  public async getBookedTimesForAllEmployees(
    @QueryParam('startDate') startDate?: string,
    @QueryParam('endDate') endDate?: string,
  ) {
    const startDateObj = startDate ? new Date(startDate) : undefined;
    const endDateObj = endDate ? new Date(endDate) : undefined;

    const bookedTimes = await this.bookedTimeService.getBookedTimesForEmployee(
      undefined,
      startDateObj,
      endDateObj,
    );

    return { data: bookedTimes };
  }

  /**
   * Dohvata BookedTime zapise za određenog zaposlenog.
   * Query parametri:
   * - startDate (opciono): početni datum za filtriranje (format: YYYY-MM-DD)
   * - endDate (opciono): krajnji datum za filtriranje (format: YYYY-MM-DD)
   */
  @OpenAPI({
    summary: 'Get booked times for a specific employee',
  })
  @Get('/employee/:employeeId')
  @ResponseSchema(FilterBookedTimeResponse)
  public async getBookedTimesForEmployee(
    @Param('employeeId') employeeId: Ref<User>,
    @QueryParam('startDate') startDate?: string,
    @QueryParam('endDate') endDate?: string,
  ) {
    const startDateObj = startDate ? new Date(startDate) : undefined;
    const endDateObj = endDate ? new Date(endDate) : undefined;

    const bookedTimes = await this.bookedTimeService.getBookedTimesForEmployee(
      employeeId,
      startDateObj,
      endDateObj,
    );

    return { data: bookedTimes };
  }

  /**
   * Dohvata pojedinačan BookedTime zapis.
   */
  @OpenAPI({ summary: 'Get a single booked time' })
  @Get('/:id')
  @ResponseSchema(FilterSingleBookedTimeResponse)
  public async getSingleBookedTime(@Param('id') id: Ref<BookedTime>) {
    const bookedTime = await this.bookedTimeService.findOneWithPopulate(id);
    return { data: bookedTime };
  }

  /**
   * Ažurira BookedTime zapis.
   */
  @OpenAPI({ summary: 'Update a booked time' })
  @Put('/:id')
  @ResponseSchema(FilterSingleBookedTimeResponse)
  public async updateBookedTime(
    @Param('id') id: Ref<BookedTime>,
    @Body() body: UpdateBookedTimeBody,
  ) {
    const bookedTime =
      await this.bookedTimeService.updateBookedTimeWithValidation(id, {
        startDateTime: body.startDateTime,
        duration: body.duration,
        employee: body.employee,
        notes: body.notes,
      });

    return {
      message: 'BookedTime updated successfully',
      bookedTimeId: id,
      data: bookedTime,
    };
  }

  /**
   * Briše BookedTime zapis.
   */
  @OpenAPI({ summary: 'Delete a booked time' })
  @Delete('/:id')
  @ResponseSchema(FilterSingleBookedTimeResponse)
  public async deleteBookedTime(@Param('id') id: Ref<BookedTime>) {
    await this.bookedTimeService.delete(id);
    return { message: 'BookedTime deleted successfully' };
  }
}
