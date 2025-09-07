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

import { FilterQueryParams } from 'api/types/filter.types';
import { ReservationService } from 'api/services/reservation.service';

import { Reservation } from 'api/models/reservation.modal';
import {
  CreateReservationBody,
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
    // Pretpostavljamo da body.dateTime sadrži kompletan datum i vreme (npr. 2025-05-25T11:45:00Z)
    const reservationDate = new Date(body.dateTime);
    const startOfDay = new Date(reservationDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(reservationDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Kreiramo filter za pretragu rezervacija za taj dan, isključujući situacije kada već postoji rezervacija za istog korisnika
    let filter: any = { dateTime: { $gte: startOfDay, $lte: endOfDay } };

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
      populate: 'service',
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
    const reservation = await this.reservationService.findOne({
      filter: { _id: id },
    });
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
    if (body.dateTime) {
      const reservationDate = new Date(body.dateTime);
      const startOfDay = new Date(reservationDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(reservationDate);
      endOfDay.setHours(23, 59, 59, 999);

      let filter: any = {
        dateTime: { $gte: startOfDay, $lte: endOfDay },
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
}
