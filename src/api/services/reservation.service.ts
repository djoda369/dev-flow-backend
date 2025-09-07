import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { CRUD } from 'utils/models/CRUD';
import { Reservation } from 'api/models/reservation.modal';

export class ReservationService extends CRUD<Reservation> {
  constructor(
    @Inject(Reservation.name)
    reservationModal: Model<Reservation>,
  ) {
    super(Reservation, reservationModal, {
      searchFields: ['dateTime, service'],
    });
  }
}
