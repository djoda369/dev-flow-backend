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

        // Get full reservation data for email (needed for template rendering)
        // This is used by both customer and employee email notifications
        const fullReservation = await reservationService.findOneWithPopulateRaw(
          data.reservation._id,
        );

        if (!fullReservation) {
          log.error('Could not load full reservation data for email', {
            reservationId: data.reservation._id,
          });
          return;
        }

        // Send booking confirmation email
        try {
          log.info('Starting to send booking confirmation email', {
            reservationId: data.reservation._id,
            hasUser: !!fullReservation.user,
            hasUserInfo: !!fullReservation.userInfo,
          });

          // Get email from reservation - always prioritize userInfo first
          let recipientEmail: string | null = null;

          // Always try userInfo first (the email that user entered)
          if (fullReservation.userInfo?.email) {
            recipientEmail = fullReservation.userInfo.email;
            log.info('Email found from userInfo (prioritized)', {
              reservationId: data.reservation._id,
              email: recipientEmail,
            });
          }

          // Fallback to user email only if userInfo doesn't have email
          if (!recipientEmail && fullReservation.user) {
            const user = fullReservation.user as any;
            if (user.email) {
              recipientEmail = user.email;
              log.info('Email found from registered user (fallback)', {
                reservationId: data.reservation._id,
                email: recipientEmail,
                userId: user._id,
              });
            }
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

        // Send employee notification email
        try {
          log.info('Starting to send employee notification email', {
            reservationId: data.reservation._id,
            hasEmployee: !!fullReservation.employee,
          });

          // Get employee email from populated employee
          let employeeEmail: string | null = null;

          if (fullReservation.employee) {
            const employee = fullReservation.employee as any;
            if (employee.email) {
              employeeEmail = employee.email;
              log.info('Employee email found', {
                reservationId: data.reservation._id,
                email: employeeEmail,
                employeeId: employee._id,
              });
            }
          }

          // Send email to employee if email exists
          // COMMENTED OUT: Employee emails are disabled
          // if (employeeEmail) {
          //   log.info('Sending employee notification email', {
          //     reservationId: data.reservation._id,
          //     email: employeeEmail,
          //   });

          //   const employeeEmailSent =
          //     await mailService.sendEmployeeReservationNotification(
          //       employeeEmail,
          //       fullReservation,
          //     );

          //   if (employeeEmailSent) {
          //     log.info('Employee notification email sent successfully', {
          //       reservationId: data.reservation._id,
          //       email: employeeEmail,
          //     });
          //   } else {
          //     log.warn('Employee notification email failed to send', {
          //       reservationId: data.reservation._id,
          //       email: employeeEmail,
          //     });
          //   }
          // } else {
          //   log.warn('No employee email found for reservation', {
          //     reservationId: data.reservation._id,
          //     hasEmployee: !!fullReservation.employee,
          //   });
          // }

          // Also send email to backstagefriseur@gmail.com
          log.info('Sending notification email to backstagefriseur@gmail.com', {
            reservationId: data.reservation._id,
          });

          const adminEmailSent =
            await mailService.sendEmployeeReservationNotification(
              'backstagefriseur@gmail.com',
              fullReservation,
            );

          if (adminEmailSent) {
            log.info('Admin notification email sent successfully', {
              reservationId: data.reservation._id,
              email: 'backstagefriseur@gmail.com',
            });
          } else {
            log.warn('Admin notification email failed to send', {
              reservationId: data.reservation._id,
              email: 'backstagefriseur@gmail.com',
            });
          }
        } catch (employeeEmailError) {
          log.error('Error sending employee notification email', {
            reservationId: data.reservation._id,
            error: employeeEmailError,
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

        // Create in-app notifications
        await notificationService.createNotifications(data);

        log.info('Notifications created for reservation.updated', {
          reservationId: data.reservation._id,
        });

        // Get full reservation data for email (needed for template rendering)
        const fullReservation = await reservationService.findOneWithPopulateRaw(
          data.reservation._id,
        );

        if (!fullReservation) {
          log.error('Could not load full reservation data for email', {
            reservationId: data.reservation._id,
          });
          return;
        }

        // Send booking update email to customer
        try {
          log.info('Starting to send booking update email', {
            reservationId: data.reservation._id,
            hasUser: !!fullReservation.user,
            hasUserInfo: !!fullReservation.userInfo,
          });

          // Get email from reservation - always prioritize userInfo first
          let recipientEmail: string | null = null;

          // Always try userInfo first (the email that user entered)
          if (fullReservation.userInfo?.email) {
            recipientEmail = fullReservation.userInfo.email;
            log.info('Email found from userInfo (prioritized)', {
              reservationId: data.reservation._id,
              email: recipientEmail,
            });
          }

          // Fallback to user email only if userInfo doesn't have email
          if (!recipientEmail && fullReservation.user) {
            const user = fullReservation.user as any;
            if (user.email) {
              recipientEmail = user.email;
              log.info('Email found from registered user (fallback)', {
                reservationId: data.reservation._id,
                email: recipientEmail,
                userId: user._id,
              });
            }
          }

          if (!recipientEmail) {
            log.warn('No email address found for reservation', {
              reservationId: data.reservation._id,
              hasUser: !!fullReservation.user,
              hasUserInfo: !!fullReservation.userInfo,
              userEmail: (fullReservation.user as any)?.email,
              userInfoEmail: fullReservation.userInfo?.email,
            });
          } else {
            log.info('Sending booking update email', {
              reservationId: data.reservation._id,
              email: recipientEmail,
            });

            const emailSent = await mailService.sendBookingUpdateEmail(
              recipientEmail,
              fullReservation,
              data.oldReservation,
            );

            if (emailSent) {
              log.info('Booking update email sent successfully', {
                reservationId: data.reservation._id,
                email: recipientEmail,
              });
            } else {
              log.warn('Booking update email failed to send', {
                reservationId: data.reservation._id,
                email: recipientEmail,
              });
            }
          }
        } catch (emailError) {
          log.error('Error sending booking update email', {
            reservationId: data.reservation._id,
            error: emailError,
          });
          // Don't throw - we don't want email failures to break the flow
        }

        // Send update notification email to backstagefriseur@gmail.com
        try {
          log.info(
            'Sending update notification email to backstagefriseur@gmail.com',
            {
              reservationId: data.reservation._id,
            },
          );

          const adminEmailSent = await mailService.sendAdminUpdateNotification(
            'backstagefriseur@gmail.com',
            fullReservation,
            data.oldReservation,
          );

          if (adminEmailSent) {
            log.info('Admin update notification email sent successfully', {
              reservationId: data.reservation._id,
              email: 'backstagefriseur@gmail.com',
            });
          } else {
            log.warn('Admin update notification email failed to send', {
              reservationId: data.reservation._id,
              email: 'backstagefriseur@gmail.com',
            });
          }
        } catch (adminEmailError) {
          log.error('Error sending admin update notification email', {
            reservationId: data.reservation._id,
            error: adminEmailError,
          });
          // Don't throw - we don't want email failures to break the flow
        }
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

        // Create in-app notifications
        await notificationService.createNotifications(data);

        log.info('Notifications created for reservation.cancelled', {
          reservationId: data.reservation._id,
        });

        // Get full reservation data for email (needed for template rendering)
        const fullReservation = await reservationService.findOneWithPopulateRaw(
          data.reservation._id,
        );

        if (!fullReservation) {
          log.error('Could not load full reservation data for email', {
            reservationId: data.reservation._id,
          });
          return;
        }

        // Send cancellation email to customer
        try {
          log.info('Starting to send cancellation email', {
            reservationId: data.reservation._id,
            hasUser: !!fullReservation.user,
            hasUserInfo: !!fullReservation.userInfo,
          });

          // Get email from reservation - always prioritize userInfo first
          let recipientEmail: string | null = null;

          // Always try userInfo first (the email that user entered)
          if (fullReservation.userInfo?.email) {
            recipientEmail = fullReservation.userInfo.email;
            log.info('Email found from userInfo (prioritized)', {
              reservationId: data.reservation._id,
              email: recipientEmail,
            });
          }

          // Fallback to user email only if userInfo doesn't have email
          if (!recipientEmail && fullReservation.user) {
            const user = fullReservation.user as any;
            if (user.email) {
              recipientEmail = user.email;
              log.info('Email found from registered user (fallback)', {
                reservationId: data.reservation._id,
                email: recipientEmail,
                userId: user._id,
              });
            }
          }

          if (!recipientEmail) {
            log.warn('No email address found for reservation', {
              reservationId: data.reservation._id,
              hasUser: !!fullReservation.user,
              hasUserInfo: !!fullReservation.userInfo,
              userEmail: (fullReservation.user as any)?.email,
              userInfoEmail: fullReservation.userInfo?.email,
            });
          } else {
            log.info('Sending cancellation email', {
              reservationId: data.reservation._id,
              email: recipientEmail,
            });

            const emailSent = await mailService.sendCanceledReservationEmail(
              recipientEmail,
              fullReservation,
            );

            if (emailSent) {
              log.info('Cancellation email sent successfully', {
                reservationId: data.reservation._id,
                email: recipientEmail,
              });
            } else {
              log.warn('Cancellation email failed to send', {
                reservationId: data.reservation._id,
                email: recipientEmail,
              });
            }
          }
        } catch (emailError) {
          log.error('Error sending cancellation email', {
            reservationId: data.reservation._id,
            error: emailError,
          });
          // Don't throw - we don't want email failures to break the flow
        }

        // Send cancellation notification email to backstagefriseur@gmail.com
        try {
          log.info(
            'Sending cancellation notification email to backstagefriseur@gmail.com',
            {
              reservationId: data.reservation._id,
            },
          );

          const adminEmailSent =
            await mailService.sendAdminCancellationNotification(
              'backstagefriseur@gmail.com',
              fullReservation,
            );

          if (adminEmailSent) {
            log.info(
              'Admin cancellation notification email sent successfully',
              {
                reservationId: data.reservation._id,
                email: 'backstagefriseur@gmail.com',
              },
            );
          } else {
            log.warn('Admin cancellation notification email failed to send', {
              reservationId: data.reservation._id,
              email: 'backstagefriseur@gmail.com',
            });
          }
        } catch (adminEmailError) {
          log.error('Error sending admin cancellation notification email', {
            reservationId: data.reservation._id,
            error: adminEmailError,
          });
          // Don't throw - we don't want email failures to break the flow
        }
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
