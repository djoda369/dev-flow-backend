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
  QueryParam,
  QueryParams,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { Reservation } from 'api/models/reservation.modal';
import { Roles } from 'api/models/user.model';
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
   * TODO: Duplicate check disabled for now - client wants no confirmation
   * Previously checked if same user/email already has reservation for that day
   */
  @OpenAPI({ summary: 'Create a new reservation' })
  @Post('/')
  public async createReservation(@Body() body: CreateReservationBody) {
    // Use createReservationWithValidation which handles multiple services
    console.log('createReservation -> body=', body);
    const reservation =
      await this.reservationService.createReservationWithValidation({
        services: body.services,
        employee: body.employee,
        startDateTime: body.startDateTime,
        user: body.user,
        userInfo: body.userInfo,
        notes: body.notes,
      });

    const reservationId = reservation._id;

    return {
      message: 'Reservation created successfully',
      reservationId: reservationId,
    };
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
      populate: 'services.service user employee',
      Model: ReservationType,
    });

    // Transform dates to local timezone
    const transformedReservations = reservations.map((reservation: any) =>
      this.reservationService.transformReservationDates(reservation),
    );

    return { data: transformedReservations, meta };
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
   * Ažurira rezervaciju.
   * TODO: Duplicate check disabled for now - client wants no confirmation
   * Previously checked if same user/email already has reservation for that day
   */
  @OpenAPI({ summary: 'Update a reservation (no authentication required)' })
  @Put('/:id')
  @ResponseSchema(FilterSingleReservationResponse)
  public async updateReservation(
    @Param('id') id: Ref<Reservation>,
    @Body() body: UpdateReservationBody,
  ) {
    console.log('updateReservation -> body=', body);
    // Use updateReservationWithValidation which handles services properly
    await this.reservationService.updateReservationWithValidation(id, {
      services: body.services,
      employee: body.employee,
      startDateTime: body.startDateTime,
      user: body.user,
      userInfo: body.userInfo,
      status: body.status,
      notes: body.notes,
    });

    return {
      message: 'Reservation updated successfully',
      reservationId: id,
    };
  }

  /**
   * Otkazuje rezervaciju (menja status na cancelled).
   */
  @OpenAPI({ summary: 'Cancel a reservation' })
  @Post('/:id/cancel')
  public async cancelReservation(@Param('id') id: Ref<Reservation>) {
    await this.reservationService.cancelReservation(id);
    return {
      message: 'Reservation cancelled successfully',
      reservationId: id,
    };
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
   * Helper function to parse service IDs with variants
   * Format: serviceId1_serviceId2~variant=VariantName_serviceId3
   */
  /** Query params often arrive as strings (e.g. extendedEvening=true). */
  private truthyQueryFlag(value: unknown): boolean {
    if (value === true) {
      return true;
    }
    if (typeof value === 'string') {
      const v = value.toLowerCase().trim();
      return v === 'true' || v === '1' || v === 'yes';
    }
    return false;
  }

  private parseServicesFromUrl(
    serviceId: string,
  ): Array<{ serviceId: string; variantTitle?: string }> {
    const parts = serviceId.split('_').filter((part) => part.trim());

    return parts.map((part) => {
      if (part.includes('~variant=')) {
        const [id, variantPart] = part.split('~variant=');
        return {
          serviceId: id.trim(),
          variantTitle: decodeURIComponent(variantPart.trim()),
        };
      }
      return { serviceId: part.trim() };
    });
  }

  /**
   * Get available employees for services
   * Podržava JEDAN ili VIŠE servisa - koristi "_" kao separator
   * Podržava varijante: serviceId~variant=VariantName
   * Primeri:
   *   - Jedan servis:  /available-employees/service456
   *   - Više servisa:  /available-employees/service1_service2_service3
   *   - Sa varijantama: /available-employees/service1~variant=LongHair_service2
   */
  @OpenAPI({ summary: 'Get available employees for a service' })
  @Get('/available-employees/:serviceId')
  public async getAvailableEmployees(@Param('serviceId') serviceId: string) {
    // Parse services with variants
    const services = this.parseServicesFromUrl(serviceId);
    const serviceIds = services.map((s) => s.serviceId);

    const employees = await this.reservationService.getAvailableEmployees(
      serviceIds as any,
    );
    return { data: employees };
  }

  /**
   * Get available days for the next 30 days starting from a given date
   * Podržava JEDAN ili VIŠE servisa - koristi "_" kao separator
   * Podržava varijante: serviceId~variant=VariantName
   * Primeri:
   *   - Jedan servis:  /available-days/emp123/service456/2025-10-15
   *   - Više servisa:  /available-days/emp123/service1_service2_service3/2025-10-15
   *   - Sa varijantama: /available-days/emp123/service1~variant=LongHair_service2/2025-10-15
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
    // Parse services with variants
    const services = this.parseServicesFromUrl(serviceId);

    const availableDays = await this.reservationService.getAvailableDays(
      employeeId as any,
      services,
      startDate,
    );
    return { data: availableDays };
  }

  /**
   * Get available days for editing an existing reservation
   * Podržava JEDAN ili VIŠE servisa - koristi "_" kao separator
   * Podržava varijante: serviceId~variant=VariantName
   * Isključuje konflikte sa rezervacijom koja se edituje
   * Primeri:
   *   - Jedan servis:  /available-days-for-edit/emp123/service456/2025-10-15/reservationId123
   *   - Više servisa:  /available-days-for-edit/emp123/service1_service2_service3/2025-10-15/reservationId123
   */
  @OpenAPI({
    summary:
      'Get available days for editing reservation (excludes current reservation from conflicts)',
  })
  @Get(
    '/available-days-for-edit/:employeeId/:serviceId/:startDate/:reservationId',
  )
  public async getAvailableDaysForEdit(
    @Param('employeeId') employeeId: string,
    @Param('serviceId') serviceId: string,
    @Param('startDate') startDate: string,
    @Param('reservationId') reservationId: string,
  ) {
    // Parse services with variants
    const services = this.parseServicesFromUrl(serviceId);

    const availableDays = await this.reservationService.getAvailableDays(
      employeeId as any,
      services,
      startDate,
      reservationId as any,
    );
    return { data: availableDays };
  }

  /**
   * Get available time slots for an employee and date
   * Podržava JEDAN ili VIŠE servisa - koristi "_" kao separator
   * Podržava varijante: serviceId~variant=VariantName
   * Primeri:
   *   - Jedan servis:  /available-slots/emp123/service456/2025-10-15
   *   - Više servisa:  /available-slots/emp123/service1_service2_service3/2025-10-15
   *   - Sa varijantama: /available-slots/emp123/service1~variant=LongHair_service2~variant=FullColor/2025-10-15
   */
  @OpenAPI({ summary: 'Get available time slots for an employee and date' })
  @Get('/available-slots/:employeeId/:serviceId/:date')
  public async getAvailableTimeSlots(
    @Param('employeeId') employeeId: string,
    @Param('serviceId') serviceId: string,
    @Param('date') date: string,
  ) {
    // Parse services with variants
    const services = this.parseServicesFromUrl(serviceId);

    const timeSlots = await this.reservationService.getAvailableTimeSlots(
      employeeId as any,
      services,
      date,
    );
    return { data: timeSlots };
  }

  /**
   * Get available time slots for editing an existing reservation
   * Podržava JEDAN ili VIŠE servisa - koristi "_" kao separator
   * Podržava varijante: serviceId~variant=VariantName
   * Isključuje konflikte sa rezervacijom koja se edituje
   * Primeri:
   *   - Jedan servis:  /available-slots-for-edit/emp123/service456/2025-10-15/reservationId123
   *   - Više servisa:  /available-slots-for-edit/emp123/service1_service2_service3/2025-10-15/reservationId123
   */
  @OpenAPI({
    summary:
      'Get available time slots for editing reservation (excludes current reservation from conflicts)',
  })
  @Get('/available-slots-for-edit/:employeeId/:serviceId/:date/:reservationId')
  public async getAvailableTimeSlotsForEdit(
    @Param('employeeId') employeeId: string,
    @Param('serviceId') serviceId: string,
    @Param('date') date: string,
    @Param('reservationId') reservationId: string,
  ) {
    // Parse services with variants
    const services = this.parseServicesFromUrl(serviceId);

    const timeSlots = await this.reservationService.getAvailableTimeSlots(
      employeeId as any,
      services,
      date,
      reservationId as any,
    );
    return { data: timeSlots };
  }

  /**
   * Staff: available time slots without rejecting when service would end after closing (dashboard / admin).
   */
  @OpenAPI({
    summary:
      'Staff — available time slots (service may extend past closing; conflicts still enforced)',
    security: [{ bearerAuth: [] }],
  })
  @Authorized([Roles.ADMIN, Roles.EMPLOYEE])
  @Get('/staff/available-slots/:employeeId/:serviceId/:date')
  public async getStaffAvailableTimeSlots(
    @Param('employeeId') employeeId: string,
    @Param('serviceId') serviceId: string,
    @Param('date') date: string,
    @QueryParam('extendedEvening') extendedEvening?: boolean,
  ) {
    const services = this.parseServicesFromUrl(serviceId);
    const useExtended = this.truthyQueryFlag(extendedEvening);

    const timeSlots = await this.reservationService.getAvailableTimeSlots(
      employeeId as any,
      services,
      date,
      undefined,
      {
        allowEndAfterClosing: true,
        ...(useExtended
          ? { slotGridEndHour: 24, relaxedEveningScheduling: true }
          : {}),
      },
    );
    return { data: timeSlots };
  }

  /**
   * Staff: available time slots for edit without end-vs-closing restriction.
   */
  @OpenAPI({
    summary:
      'Staff — available slots for editing reservation (excludes current; may extend past closing)',
    security: [{ bearerAuth: [] }],
  })
  @Authorized([Roles.ADMIN, Roles.EMPLOYEE])
  @Get(
    '/staff/available-slots-for-edit/:employeeId/:serviceId/:date/:reservationId',
  )
  public async getStaffAvailableTimeSlotsForEdit(
    @Param('employeeId') employeeId: string,
    @Param('serviceId') serviceId: string,
    @Param('date') date: string,
    @Param('reservationId') reservationId: string,
    @QueryParam('extendedEvening') extendedEvening?: boolean,
  ) {
    const services = this.parseServicesFromUrl(serviceId);
    const useExtended = this.truthyQueryFlag(extendedEvening);

    const timeSlots = await this.reservationService.getAvailableTimeSlots(
      employeeId as any,
      services,
      date,
      reservationId as any,
      {
        allowEndAfterClosing: true,
        ...(useExtended
          ? { slotGridEndHour: 24, relaxedEveningScheduling: true }
          : {}),
      },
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
    const { services, employee, startDateTime, user, userInfo } = body;

    const reservation =
      await this.reservationService.createReservationWithValidation({
        services,
        employee,
        startDateTime,
        user,
        userInfo,
      });

    return { data: reservation };
  }

  /**
   * Get user's future reservations
   */
  @OpenAPI({ summary: 'Get user future reservations' })
  @Get('/user/:userId/future')
  @ResponseSchema(FilterReservationResponse)
  public async getUserFutureReservations(@Param('userId') userId: string) {
    const reservations =
      await this.reservationService.getUserFutureReservations(userId as any);
    return { data: reservations };
  }

  /**
   * Get user's past reservations
   */
  @OpenAPI({ summary: 'Get user past reservations' })
  @Get('/user/:userId/past')
  @ResponseSchema(FilterReservationResponse)
  public async getUserPastReservations(@Param('userId') userId: string) {
    const reservations = await this.reservationService.getUserPastReservations(
      userId as any,
    );
    return { data: reservations };
  }

  /**
   * Get guest user's future reservations by email
   */
  @OpenAPI({ summary: 'Get guest user future reservations by email' })
  @Get('/guest/:email/future')
  @ResponseSchema(FilterReservationResponse)
  public async getGuestFutureReservations(@Param('email') email: string) {
    const reservations =
      await this.reservationService.getGuestFutureReservations(email);
    return { data: reservations };
  }

  /**
   * Get guest user's past reservations by email
   */
  @OpenAPI({ summary: 'Get guest user past reservations by email' })
  @Get('/guest/:email/past')
  @ResponseSchema(FilterReservationResponse)
  public async getGuestPastReservations(@Param('email') email: string) {
    const reservations =
      await this.reservationService.getGuestPastReservations(email);
    return { data: reservations };
  }
}
