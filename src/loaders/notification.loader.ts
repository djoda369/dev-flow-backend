import { MicroframeworkLoader } from 'microframework-w3tec';
import Container from 'typedi';

import { MailSerivce } from 'api/services/mail.service';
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
    const mailService = Container.get(MailSerivce);

    // Get event emitter from reservation service
    const eventEmitter = reservationService.getEventEmitter();

    // Listen to reservation events
    eventEmitter.on('reservation.created', async (data) => {
      try {
        log.info('Reservation created event received', {
          reservationId: data.reservation._id,
        });

        // Create in-app notifications
        await notificationService.createNotifications(data);

        log.info('Notifications created for reservation.created', {
          reservationId: data.reservation._id,
        });

        // Send booking confirmation email
        try {
          log.info('Starting to send booking confirmation email', {
            reservationId: data.reservation._id,
            hasUser: !!data.reservation.user,
            hasUserInfo: !!data.reservation.userInfo,
          });

          // Get full reservation data for email (needed for template rendering)
          const fullReservation = await reservationService.findOneWithPopulate(
            data.reservation._id,
          );

          if (!fullReservation) {
            log.error('Could not load full reservation data for email', {
              reservationId: data.reservation._id,
            });
            return;
          }

          log.info('Full reservation data loaded', {
            reservationId: data.reservation._id,
            hasUser: !!fullReservation.user,
            hasUserInfo: !!fullReservation.userInfo,
          });

          // Get email from reservation (user or userInfo)
          let recipientEmail: string | null = null;

          // Try to get email from populated user first
          if (fullReservation.user) {
            const user = fullReservation.user as any;
            if (user.email) {
              recipientEmail = user.email;
              log.info('Email found from registered user', {
                reservationId: data.reservation._id,
                email: recipientEmail,
                userId: user._id,
              });
            }
          }

          // If no email from user, try userInfo
          if (!recipientEmail && fullReservation.userInfo?.email) {
            recipientEmail = fullReservation.userInfo.email;
            log.info('Email found from guest userInfo', {
              reservationId: data.reservation._id,
              email: recipientEmail,
            });
          }

          if (!recipientEmail) {
            log.warn('No email address found for reservation', {
              reservationId: data.reservation._id,
              hasUser: !!fullReservation.user,
              hasUserInfo: !!fullReservation.userInfo,
              userEmail: (fullReservation.user as any)?.email,
              userInfoEmail: fullReservation.userInfo?.email,
            });
            return;
          }

          log.info('Sending booking confirmation email', {
            reservationId: data.reservation._id,
            email: recipientEmail,
          });

          const emailSent = await mailService.sendReservationDetails(
            recipientEmail,
            fullReservation,
          );

          if (emailSent) {
            log.info('Booking confirmation email sent successfully', {
              reservationId: data.reservation._id,
              email: recipientEmail,
            });
          } else {
            log.warn('Booking confirmation email failed to send', {
              reservationId: data.reservation._id,
              email: recipientEmail,
            });
          }
        } catch (emailError) {
          log.error('Error sending booking confirmation email', {
            reservationId: data.reservation._id,
            error: emailError,
          });
          // Don't throw - we don't want email failures to break the flow
        }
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
