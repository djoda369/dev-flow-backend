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
  QueryParams,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { Reservation } from 'api/models/reservation.modal';
import { ReservationService } from 'api/services/reservation.service';
import { FilterQueryParams } from 'api/types/filter.types';
import {
  CreateReservationBody,
  CreateReservationFlowBody,
  FilterReservationResponse,
  FilterSingleReservationResponse,
  ReservationType,
  UpdateReservationBody,
} from 'api/types/reservation.types';

@JsonController('/reservation')
export class ReservationController {
  constructor(private reservationService: ReservationService) {}

  /**
   * Kreira novu rezervaciju.
   * Pre kreiranja proverava da li isti korisnik ili email već ima rezervaciju za taj dan.
   */
  @OpenAPI({ summary: 'Create a new reservation' })
  @Post('/')
  public async createReservation(@Body() body: CreateReservationBody) {
    await this.reservationService.create(body);
    return { message: 'Reservation created successfully' };
  }

  /**
   * Dohvata sve rezervacije sa opcijama filtera i paginacije.
   */
  @OpenAPI({ summary: 'Get all reservations' })
  @Get('/')
  @ResponseSchema(FilterReservationResponse)
  public async getReservations(
    @QueryParams() queryParams: FilterQueryParams<Reservation>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: reservations, meta } = await this.reservationService.filter({
      limit,
      page,
      sort,
      filter,
      q,
      populate: 'service user employee',
      Model: ReservationType,
    });

    return { data: reservations, meta };
  }

  /**
   * Dohvata pojedinačnu rezervaciju.
   */
  @OpenAPI({ summary: 'Get a single reservation' })
  @Get('/:id')
  @ResponseSchema(FilterSingleReservationResponse)
  public async getSingleReservation(@Param('id') id: Ref<Reservation>) {
    const reservation = await this.reservationService.findOneWithPopulate(id);
    return { data: reservation };
  }

  /**
   * Ažurira rezervaciju. Ukoliko se menja datum i vreme ili korisnički podaci,
   * proverava se da li već postoji rezervacija za taj dan za istog korisnika.
   */
  @OpenAPI({ summary: 'Update a reservation' })
  @Put('/:id')
  @ResponseSchema(FilterSingleReservationResponse)
  public async updateReservation(
    @Param('id') id: Ref<Reservation>,
    @Body() body: UpdateReservationBody,
  ) {
    // Ako se menja datum/vreme (ili korisnički podaci), proveravamo duplikate
    if (body.startDateTime) {
      const reservationDate = new Date(body.startDateTime);
      const startOfDay = new Date(reservationDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(reservationDate);
      endOfDay.setHours(23, 59, 59, 999);

      const filter: any = {
        startDateTime: { $gte: startOfDay, $lte: endOfDay },
        _id: { $ne: id },
      };

      if (body.user) {
        filter.user = body.user;
      } else if (body.userInfo && body.userInfo.email) {
        filter['userInfo.email'] = body.userInfo.email;
      }

      const existingReservation = await this.reservationService.findOne({
        filter,
      });
      if (existingReservation) {
        throw new Error('You already have a reservation on that day.');
      }
    }

    const reservation = await this.reservationService.updateOneById(id, body);
    return { data: reservation };
  }

  /**
   * Briše rezervaciju.
   */
  @OpenAPI({ summary: 'Delete a reservation' })
  @Delete('/:id')
  @ResponseSchema(FilterSingleReservationResponse)
  public async deleteReservation(@Param('id') id: Ref<Reservation>) {
    await this.reservationService.delete(id);
    return { message: 'Reservation deleted successfully' };
  }

  /**
   * Get available employees for a service
   */
  @OpenAPI({ summary: 'Get available employees for a service' })
  @Get('/available-employees/:serviceId')
  public async getAvailableEmployees(@Param('serviceId') serviceId: string) {
    const employees = await this.reservationService.getAvailableEmployees(
      serviceId as any,
    );
    return { data: employees };
  }

  /**
   * Get available days for the next 30 days starting from a given date
   */
  @OpenAPI({
    summary:
      'Get available days for the next 30 days for an employee and service',
  })
  @Get('/available-days/:employeeId/:serviceId/:startDate')
  public async getAvailableDays(
    @Param('employeeId') employeeId: string,
    @Param('serviceId') serviceId: string,
    @Param('startDate') startDate: string,
  ) {
    const availableDays = await this.reservationService.getAvailableDays(
      employeeId as any,
      serviceId as any,
      startDate,
    );
    return { data: availableDays };
  }

  /**
   * Get available time slots for an employee and date
   */
  @OpenAPI({ summary: 'Get available time slots for an employee and date' })
  @Get('/available-slots/:employeeId/:serviceId/:date')
  public async getAvailableTimeSlots(
    @Param('employeeId') employeeId: string,
    @Param('serviceId') serviceId: string,
    @Param('date') date: string,
  ) {
    const timeSlots = await this.reservationService.getAvailableTimeSlots(
      employeeId as any,
      serviceId as any,
      date,
    );
    return { data: timeSlots };
  }

  /**
   * Create reservation with full flow validation
   */
  @OpenAPI({ summary: 'Create reservation with full validation' })
  @Post('/create-flow')
  @ResponseSchema(FilterSingleReservationResponse)
  public async createReservationFlow(@Body() body: CreateReservationFlowBody) {
    const { service, employee, startDateTime, user, userInfo } = body;

    const reservation =
      await this.reservationService.createReservationWithValidation({
        service,
        employee,
        startDateTime,
        user,
        userInfo,
      });

    return { data: reservation };
  }
}
