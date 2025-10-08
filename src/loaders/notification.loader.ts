import { MicroframeworkLoader } from 'microframework-w3tec';
import Container from 'typedi';

import { NotificationService } from 'api/services/notification.service';
import { ReservationService } from 'api/services/reservation.service';
import { Logger } from 'utils/logger';

/**
 * notificationLoader
 * ------------------------------
 * Inicijalizuje event listener-e za notifikacije na rezervacijama
 */
export const notificationLoader: MicroframeworkLoader = () => {
  const log = new Logger(__filename);

  try {
    // Get services from container
    const reservationService = Container.get(ReservationService);
    const notificationService = Container.get(NotificationService);

    // Get event emitter from reservation service
    const eventEmitter = reservationService.getEventEmitter();

    // Listen to reservation events
    eventEmitter.on('reservation.created', async (data) => {
      try {
        log.info('Reservation created event received', {
          reservationId: data.reservation._id,
        });

        await notificationService.createNotifications(data);

        log.info('Notifications created for reservation.created', {
          reservationId: data.reservation._id,
        });
      } catch (error) {
        log.error(
          'Failed to create notifications for reservation.created',
          error,
        );
      }
    });

    eventEmitter.on('reservation.updated', async (data) => {
      try {
        log.info('Reservation updated event received', {
          reservationId: data.reservation._id,
          isEmployeeChanged: data.isEmployeeChanged,
        });

        await notificationService.createNotifications(data);

        log.info('Notifications created for reservation.updated', {
          reservationId: data.reservation._id,
        });
      } catch (error) {
        log.error(
          'Failed to create notifications for reservation.updated',
          error,
        );
      }
    });

    eventEmitter.on('reservation.cancelled', async (data) => {
      try {
        log.info('Reservation cancelled event received', {
          reservationId: data.reservation._id,
        });

        await notificationService.createNotifications(data);

        log.info('Notifications created for reservation.cancelled', {
          reservationId: data.reservation._id,
        });
      } catch (error) {
        log.error(
          'Failed to create notifications for reservation.cancelled',
          error,
        );
      }
    });

    log.info('Notification event listeners initialized successfully');
  } catch (error) {
    log.error('Failed to initialize notification event listeners', error);
  }
};
