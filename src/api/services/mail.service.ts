import fs from 'fs';
import path from 'path';

import { Ref } from '@typegoose/typegoose';
import mailjet from 'node-mailjet';
import { Service } from 'typedi';

import { User } from 'api/models/user.model';
import { env } from 'env';
import { Logger } from 'utils/logger';
import { readFile } from 'utils/readFile';

@Service()
export class MailSerivce {
  mailjet: any;
  private log: Logger;

  constructor() {
    this.mailjet = mailjet.connect(env.mailjet.apiKey, env.mailjet.apiSecret);
    this.log = new Logger(__filename);
  }

  /**
   * Get template path that works in both development and production
   * In production (build), templates are in dist/utils/mail/templates/
   * In development, templates are in src/utils/mail/templates/
   */
  private getTemplatePath(templateName: string): string {
    const distPath = path.join(
      process.cwd(),
      'dist/utils/mail/templates',
      templateName,
    );
    const srcPath = path.join(
      process.cwd(),
      'src/utils/mail/templates',
      templateName,
    );

    // Check if dist path exists (production build)
    if (fs.existsSync(distPath)) {
      return distPath;
    }

    // Fallback to src path (development)
    if (fs.existsSync(srcPath)) {
      return srcPath;
    }

    // If neither exists, log warning and return src path as default
    this.log.warn('Template not found in dist or src, using src path', {
      distPath,
      srcPath,
      templateName,
    });

    return srcPath;
  }

  public async sendForgotPasswordEmail(email: string, userId: Ref<User>) {
    const templatePath = this.getTemplatePath('forgot-password.jade');
    const html = await readFile({
      path: templatePath,
      context: {
        user_id: userId,
        welcome_label: 'Welcome!',
        description_label: 'Click on the button and reset your password',
        confirm_account_label: 'Reset password',
      },
    });

    try {
      const resp = await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: 'noreply@backstagefriseur.at',
                Name: 'Backstage Friseur',
              },
              To: [{ Email: email }],
              Subject: 'Reset your password',
              HTMLPart: html,
              // Dodaj i plain text – nekad pomaže dostavljivosti:
              TextPart: 'Click the button to reset your password.',
              ReplyTo: {
                Email: 'backstagefriseur@gmail.com',
                Name: 'Support',
              },
              // (opciono) CustomID: 'forgot-password',
            },
          ],
        });

      // Mailjet vraća listu Messages sa detaljima po primaocu
      const info = resp.body; // { Messages: [{ Status, To: [{Email, MessageUUID, MessageID, MessageHref, ...}], ...}] }
      console.log('Mailjet response:', JSON.stringify(info, null, 2));

      // Brzi sanity check:
      const status = info?.Messages?.[0]?.Status;
      const firstTo = info?.Messages?.[0]?.To?.[0];
      console.log(
        'Status:',
        status,
        'MessageID:',
        firstTo?.MessageID,
        'Email:',
        firstTo?.Email,
      );

      return true;
    } catch (err: any) {
      console.error('Mailjet error:', {
        statusCode: err?.statusCode,
        body: err?.response?.body, // ovde su detalji: ErrorIdentifier, ErrorMessage, etc.
        message: err?.message,
      });
      throw err;
    }
  }

  public async sendReservationDetails(
    email: string,
    reservation: any,
  ): Promise<boolean> {
    try {
      this.log.info('Starting sendReservationDetails', {
        email,
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
        totalDuration: reservation.totalDuration,
        totalPrice: reservation.totalPrice,
        servicesCount: reservation.services?.length || 0,
      });

      // Validate input
      if (!email) {
        this.log.error('Email address is missing', {
          reservationId: reservation._id,
        });
        return false;
      }

      if (!reservation) {
        this.log.error('Reservation data is missing', { email });
        return false;
      }

      // Format date and time from reservation
      this.log.info('Formatting date and time', {
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
      });

      const startDate = new Date(reservation.startDateTime);
      if (isNaN(startDate.getTime())) {
        this.log.error('Invalid startDateTime', {
          reservationId: reservation._id,
          startDateTime: reservation.startDateTime,
        });
        return false;
      }

      const bookingTime = startDate.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const bookingDate = startDate.toLocaleDateString('de-DE', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
      const bookingDateFull = startDate.toLocaleDateString('de-DE', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });

      this.log.info('Date and time formatted', {
        reservationId: reservation._id,
        bookingTime,
        bookingDate,
        bookingDateFull,
      });

      // Format total duration
      const hours = Math.floor(reservation.totalDuration / 60);
      const minutes = reservation.totalDuration % 60;
      let totalDuration = '';
      if (hours > 0 && minutes > 0) {
        totalDuration = `${hours} Std. ${minutes} Min.`;
      } else if (hours > 0) {
        totalDuration = `${hours} Std.`;
      } else {
        totalDuration = `${minutes} Min.`;
      }

      this.log.info('Duration formatted', {
        reservationId: reservation._id,
        totalDuration,
        totalMinutes: reservation.totalDuration,
      });

      // Build services array for template
      this.log.info('Building services array', {
        reservationId: reservation._id,
        servicesCount: reservation.services?.length || 0,
      });

      const services = (reservation.services || []).map((serviceItem: any) => {
        const service = serviceItem.service;
        const serviceName = service?.name || 'Unknown Service';
        let details = '';

        // Add variant information if exists
        if (serviceItem.variantTitle) {
          details = serviceItem.variantTitle;
        }

        // Add duration if provided separately (fallback)
        if (!details && serviceItem.duration) {
          const serviceHours = Math.floor(serviceItem.duration / 60);
          const serviceMinutes = serviceItem.duration % 60;
          if (serviceHours > 0 && serviceMinutes > 0) {
            details = `${serviceHours} Std. ${serviceMinutes} Min.`;
          } else if (serviceHours > 0) {
            details = `${serviceHours} Std.`;
          } else {
            details = `${serviceMinutes} Min.`;
          }
        }

        return {
          name: serviceName,
          staffName: reservation.employee?.name || 'Unknown Staff',
          details: details,
          price: serviceItem.price,
        };
      });

      this.log.info('Services array built', {
        reservationId: reservation._id,
        services: services.map((s) => ({
          name: s.name,
          staffName: s.staffName,
          price: s.price,
        })),
      });

      // Get customer data - always prioritize userInfo first (the data user entered)
      let customerName = 'Unbekannt';
      if (reservation.userInfo) {
        customerName = reservation.userInfo.name || 'Unbekannt';
      } else if (reservation.user) {
        // Fallback to user data only if userInfo doesn't exist
        const user = reservation.user as any;
        customerName = user.name || 'Unbekannt';
      }

      // Get employee name
      const employeeName =
        (reservation.employee as any)?.name ||
        reservation.employee?.name ||
        'Unbekannt';

      // Combine services description
      // Use variantTitle (details) if it exists and is different from service name, otherwise use service name
      const combinedServiceDescription = (reservation.services || [])
        .map((serviceItem: any) => {
          const service = serviceItem.service;
          const serviceName = service?.name || 'Unknown Service';

          // If variantTitle exists and is different from service name, use variantTitle
          // Otherwise use service name
          if (
            serviceItem.variantTitle &&
            serviceItem.variantTitle !== serviceName
          ) {
            return `${serviceName}, ${serviceItem.variantTitle}`;
          }
          return serviceName;
        })
        .join(', ');

      this.log.info('Customer and employee data extracted', {
        reservationId: reservation._id,
        customerName,
        employeeName,
        combinedServiceDescription,
      });

      // Get email from user or userInfo
      const recipientEmail = email;

      // Render email template
      const templatePath = this.getTemplatePath('booking-confirmation.jade');
      this.log.info('Rendering email template', {
        reservationId: reservation._id,
        templatePath,
      });

      const html = await readFile({
        path: templatePath,
        context: {
          orderId: reservation._id,
          bookingTime,
          bookingDate,
          bookingDateFull,
          totalDuration,
          services,
          totalAmount: reservation.totalPrice,
          customerName,
          employeeName,
          combinedServiceDescription,
        },
      });

      this.log.info('Email template rendered successfully', {
        reservationId: reservation._id,
        htmlLength: html?.length || 0,
      });

      // Send email via Mailjet
      this.log.info('Sending email via Mailjet', {
        reservationId: reservation._id,
        recipientEmail,
        fromEmail: 'noreply@backstagefriseur.at',
        subject: 'Ihre Buchungsbestätigung - Backstage Friseur',
      });

      // Add unique identifier to subject to prevent email threading
      const uniqueSubject = `Ihre Buchungsbestätigung - Backstage Friseur [${reservation._id}]`;

      const resp = await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: 'noreply@backstagefriseur.at',
                Name: 'Backstage Friseur',
              },
              To: [{ Email: recipientEmail }],
              Subject: uniqueSubject,
              HTMLPart: html,
              TextPart: `Ihre Buchung ist am ${bookingDate} um ${bookingTime} bestätigt.`,
              ReplyTo: {
                Email: 'backstagefriseur@gmail.com',
                Name: 'Backstage Friseur Support',
              },
              Headers: {
                'X-Entity-Ref-ID': String(reservation._id),
              },
            },
          ],
        });

      const info = resp.body;
      const status = info?.Messages?.[0]?.Status;
      const firstTo = info?.Messages?.[0]?.To?.[0];

      this.log.info('Mailjet response received', {
        reservationId: reservation._id,
        recipientEmail,
        status,
        messageId: firstTo?.MessageID,
        messageUuid: firstTo?.MessageUUID,
        messageHref: firstTo?.MessageHref,
        fullResponse: JSON.stringify(info, null, 2),
      });

      // Log additional details from Mailjet response
      if (info?.Messages?.[0]) {
        const message = info.Messages[0];
        this.log.info('Mailjet message details', {
          reservationId: reservation._id,
          recipientEmail,
          status: message.Status,
          to: message.To?.map((t: any) => ({
            email: t.Email,
            messageId: t.MessageID,
            messageUuid: t.MessageUUID,
          })),
        });
      }

      if (status === 'success') {
        this.log.info('Booking confirmation email sent successfully', {
          reservationId: reservation._id,
          recipientEmail,
          messageId: firstTo?.MessageID,
        });
        return true;
      } else {
        this.log.warn('Mailjet returned non-success status', {
          reservationId: reservation._id,
          recipientEmail,
          status,
          response: info,
        });
        return false;
      }
    } catch (err: any) {
      this.log.error('Error sending reservation email', {
        reservationId: reservation._id,
        email,
        error: {
          message: err?.message,
          stack: err?.stack,
          statusCode: err?.statusCode,
          statusText: err?.statusText,
          response: err?.response
            ? {
                status: err.response.status,
                statusText: err.response.statusText,
                data: err.response.data,
                body: err.response.body,
              }
            : undefined,
          body: err?.response?.body,
        },
      });

      // Log full error details for debugging
      if (err?.response?.body) {
        this.log.error('Mailjet error response body', {
          reservationId: reservation._id,
          email,
          errorBody: JSON.stringify(err.response.body, null, 2),
        });
      }

      // Don't throw - we don't want email failures to break reservation flow
      return false;
    }
  }

  public async sendEmployeeReservationNotification(
    email: string,
    reservation: any,
  ): Promise<boolean> {
    try {
      this.log.info('Starting sendEmployeeReservationNotification', {
        email,
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
        totalDuration: reservation.totalDuration,
        totalPrice: reservation.totalPrice,
        servicesCount: reservation.services?.length || 0,
      });

      // Validate input
      if (!email) {
        this.log.error('Email address is missing', {
          reservationId: reservation._id,
        });
        return false;
      }

      if (!reservation) {
        this.log.error('Reservation data is missing', { email });
        return false;
      }

      // Format date and time from reservation
      this.log.info('Formatting date and time', {
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
      });

      const startDate = new Date(reservation.startDateTime);
      if (isNaN(startDate.getTime())) {
        this.log.error('Invalid startDateTime', {
          reservationId: reservation._id,
          startDateTime: reservation.startDateTime,
        });
        return false;
      }

      const bookingTime = startDate.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const bookingDate = startDate.toLocaleDateString('de-DE', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });

      this.log.info('Date and time formatted', {
        reservationId: reservation._id,
        bookingTime,
        bookingDate,
      });

      // Format total duration
      const hours = Math.floor(reservation.totalDuration / 60);
      const minutes = reservation.totalDuration % 60;
      let totalDuration = '';
      if (hours > 0 && minutes > 0) {
        totalDuration = `${hours} Std. ${minutes} Min.`;
      } else if (hours > 0) {
        totalDuration = `${hours} Std.`;
      } else {
        totalDuration = `${minutes} Min.`;
      }

      // Get customer data - always prioritize userInfo first (the data user entered)
      let customerName = 'Unbekannt';
      let customerEmail: string | undefined;
      let customerPhone: string | undefined;

      // Always try userInfo first (the data that user entered)
      if (reservation.userInfo) {
        customerName = reservation.userInfo.name || 'Unbekannt';
        customerEmail = reservation.userInfo.email;
        customerPhone = reservation.userInfo.phone;
      } else if (reservation.user) {
        // Fallback to user data only if userInfo doesn't exist
        const user = reservation.user as any;
        customerName = user.name || 'Unbekannt';
        customerEmail = user.email;
        customerPhone = user.phone;
      }

      // Get employee name
      const employeeName =
        (reservation.employee as any)?.name ||
        reservation.employee?.name ||
        'Unbekannt';

      this.log.info('Customer data extracted', {
        reservationId: reservation._id,
        customerName,
        customerEmail,
        customerPhone,
      });

      // Build services array for template
      this.log.info('Building services array', {
        reservationId: reservation._id,
        servicesCount: reservation.services?.length || 0,
      });

      const services = (reservation.services || []).map((serviceItem: any) => {
        const service = serviceItem.service;
        const serviceName = service?.name || 'Unknown Service';
        let details = '';

        // Add variant information if exists
        if (serviceItem.variantTitle) {
          details = serviceItem.variantTitle;
        }

        // Add duration if provided separately (fallback)
        if (!details && serviceItem.duration) {
          const serviceHours = Math.floor(serviceItem.duration / 60);
          const serviceMinutes = serviceItem.duration % 60;
          if (serviceHours > 0 && serviceMinutes > 0) {
            details = `${serviceHours} Std. ${serviceMinutes} Min.`;
          } else if (serviceHours > 0) {
            details = `${serviceHours} Std.`;
          } else {
            details = `${serviceMinutes} Min.`;
          }
        }

        return {
          name: serviceName,
          details: details,
          price: serviceItem.price,
        };
      });

      this.log.info('Services array built', {
        reservationId: reservation._id,
        services: services.map((s) => ({
          name: s.name,
          price: s.price,
        })),
      });

      // Render email template
      const templatePath = this.getTemplatePath(
        'employee-reservation-notification.jade',
      );
      this.log.info('Rendering email template', {
        reservationId: reservation._id,
        templatePath,
      });

      // Get first service name for subject (short version)
      const firstServiceName =
        services && services.length > 0 ? services[0].name : 'Service';

      const html = await readFile({
        path: templatePath,
        context: {
          bookingTime,
          bookingDate,
          totalDuration,
          customerName,
          customerEmail,
          customerPhone,
          services,
          totalAmount: reservation.totalPrice,
          employeeName,
        },
      });

      this.log.info('Email template rendered successfully', {
        reservationId: reservation._id,
        htmlLength: html?.length || 0,
      });

      // Send email via Mailjet
      this.log.info('Sending email via Mailjet', {
        reservationId: reservation._id,
        recipientEmail: email,
        fromEmail: 'noreply@backstagefriseur.at',
        subject: 'Neue Reservierung - Backstage Friseur',
      });

      // Format subject: Neue Reservierung {Datum}, {Uhrzeit} – {Kunde} – {Service kurz} – {Mitarbeiter} – {Preis}
      const formattedDate = startDate.toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
      });
      const formattedTime = startDate.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const formattedPrice = `${reservation.totalPrice} €`;
      const uniqueSubject = `Neue Reservierung ${formattedDate}, ${formattedTime} – ${customerName} – ${firstServiceName} – ${employeeName} – ${formattedPrice}`;

      const resp = await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: 'noreply@backstagefriseur.at',
                Name: 'Backstage Friseur',
              },
              To: [{ Email: email }],
              Subject: uniqueSubject,
              HTMLPart: html,
              TextPart: `Sie haben eine neue Reservierung am ${bookingDate} um ${bookingTime}.`,
              ReplyTo: {
                Email: 'backstagefriseur@gmail.com',
                Name: 'Backstage Friseur Support',
              },
              Headers: {
                'X-Entity-Ref-ID': String(reservation._id),
              },
            },
          ],
        });

      const info = resp.body;
      const status = info?.Messages?.[0]?.Status;
      const firstTo = info?.Messages?.[0]?.To?.[0];

      this.log.info('Mailjet response received', {
        reservationId: reservation._id,
        recipientEmail: email,
        status,
        messageId: firstTo?.MessageID,
        messageUuid: firstTo?.MessageUUID,
        messageHref: firstTo?.MessageHref,
        fullResponse: JSON.stringify(info, null, 2),
      });

      if (status === 'success') {
        this.log.info(
          'Employee reservation notification email sent successfully',
          {
            reservationId: reservation._id,
            recipientEmail: email,
            messageId: firstTo?.MessageID,
          },
        );
        return true;
      } else {
        this.log.warn('Mailjet returned non-success status', {
          reservationId: reservation._id,
          recipientEmail: email,
          status,
          response: info,
        });
        return false;
      }
    } catch (err: any) {
      this.log.error('Error sending employee reservation notification email', {
        reservationId: reservation._id,
        email,
        error: {
          message: err?.message,
          stack: err?.stack,
          statusCode: err?.statusCode,
          statusText: err?.statusText,
          response: err?.response
            ? {
                status: err.response.status,
                statusText: err.response.statusText,
                data: err.response.data,
                body: err.response.body,
              }
            : undefined,
          body: err?.response?.body,
        },
      });

      // Log full error details for debugging
      if (err?.response?.body) {
        this.log.error('Mailjet error response body', {
          reservationId: reservation._id,
          email,
          errorBody: JSON.stringify(err.response.body, null, 2),
        });
      }

      // Don't throw - we don't want email failures to break reservation flow
      return false;
    }
  }

  public async sendBookingUpdateEmail(
    email: string,
    reservation: any,
    oldReservation?: any,
  ): Promise<boolean> {
    try {
      this.log.info('Starting sendBookingUpdateEmail', {
        email,
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
        totalDuration: reservation.totalDuration,
        totalPrice: reservation.totalPrice,
        servicesCount: reservation.services?.length || 0,
      });

      // Format previous time if reservation time changed (declare early for template)
      let previousBookingTime: string | undefined;
      let previousBookingDate: string | undefined;
      let previousTotalDuration: string | undefined;

      // Validate input
      if (!email) {
        this.log.error('Email address is missing', {
          reservationId: reservation._id,
        });
        return false;
      }

      if (!reservation) {
        this.log.error('Reservation data is missing', { email });
        return false;
      }

      // Format date and time from reservation
      this.log.info('Formatting date and time', {
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
      });

      const startDate = new Date(reservation.startDateTime);
      if (isNaN(startDate.getTime())) {
        this.log.error('Invalid startDateTime', {
          reservationId: reservation._id,
          startDateTime: reservation.startDateTime,
        });
        return false;
      }

      const bookingTime = startDate.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const bookingDate = startDate.toLocaleDateString('de-DE', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });

      this.log.info('Date and time formatted', {
        reservationId: reservation._id,
        bookingTime,
        bookingDate,
      });

      // Format total duration
      const hours = Math.floor(reservation.totalDuration / 60);
      const minutes = reservation.totalDuration % 60;
      let totalDuration = '';
      if (hours > 0 && minutes > 0) {
        totalDuration = `${hours} Std. ${minutes} Min.`;
      } else if (hours > 0) {
        totalDuration = `${hours} Std.`;
      } else {
        totalDuration = `${minutes} Min.`;
      }

      this.log.info('Duration formatted', {
        reservationId: reservation._id,
        totalDuration,
        totalMinutes: reservation.totalDuration,
      });

      // Build services array for template
      this.log.info('Building services array', {
        reservationId: reservation._id,
        servicesCount: reservation.services?.length || 0,
      });

      const services = (reservation.services || []).map((serviceItem: any) => {
        const service = serviceItem.service;
        const serviceName = service?.name || 'Unknown Service';
        let details = '';

        // Add variant information if exists
        if (serviceItem.variantTitle) {
          details = serviceItem.variantTitle;
        }

        // Add duration if provided separately (fallback)
        if (!details && serviceItem.duration) {
          const serviceHours = Math.floor(serviceItem.duration / 60);
          const serviceMinutes = serviceItem.duration % 60;
          if (serviceHours > 0 && serviceMinutes > 0) {
            details = `${serviceHours} Std. ${serviceMinutes} Min.`;
          } else if (serviceHours > 0) {
            details = `${serviceHours} Std.`;
          } else {
            details = `${serviceMinutes} Min.`;
          }
        }

        return {
          name: serviceName,
          staffName: reservation.employee?.name || 'Unknown Staff',
          details: details,
          price: serviceItem.price,
        };
      });

      this.log.info('Services array built', {
        reservationId: reservation._id,
        services: services.map((s) => ({
          name: s.name,
          staffName: s.staffName,
          price: s.price,
        })),
      });

      if (
        oldReservation?.startDateTime &&
        new Date(oldReservation.startDateTime).getTime() !==
          new Date(reservation.startDateTime).getTime()
      ) {
        const prevStartDate = new Date(oldReservation.startDateTime);
        previousBookingTime = prevStartDate.toLocaleTimeString('de-DE', {
          hour: '2-digit',
          minute: '2-digit',
        });
        previousBookingDate = prevStartDate.toLocaleDateString('de-DE', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
        const prevHours = Math.floor((oldReservation.totalDuration || 0) / 60);
        const prevMinutes = (oldReservation.totalDuration || 0) % 60;
        if (prevHours > 0 && prevMinutes > 0) {
          previousTotalDuration = `${prevHours} Std. ${prevMinutes} Min.`;
        } else if (prevHours > 0) {
          previousTotalDuration = `${prevHours} Std.`;
        } else {
          previousTotalDuration = `${prevMinutes} Min.`;
        }
      }

      // Render email template
      const templatePath = this.getTemplatePath('booking-update.jade');
      this.log.info('Rendering email template', {
        reservationId: reservation._id,
        templatePath,
      });

      const html = await readFile({
        path: templatePath,
        context: {
          orderId: reservation._id,
          bookingTime,
          bookingDate,
          totalDuration,
          services,
          totalAmount: reservation.totalPrice,
          previousBookingTime,
          previousBookingDate,
          previousTotalDuration,
        },
      });

      this.log.info('Email template rendered successfully', {
        reservationId: reservation._id,
        htmlLength: html?.length || 0,
      });

      // Send email via Mailjet
      this.log.info('Sending email via Mailjet', {
        reservationId: reservation._id,
        recipientEmail: email,
        fromEmail: 'noreply@backstagefriseur.at',
        subject: 'Ihre Buchung wurde aktualisiert - Backstage Friseur',
      });

      // Add unique identifier to subject to prevent email threading
      const uniqueSubject = `Ihre Buchung wurde aktualisiert - Backstage Friseur [${reservation._id}]`;

      const resp = await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: 'noreply@backstagefriseur.at',
                Name: 'Backstage Friseur',
              },
              To: [{ Email: email }],
              Subject: uniqueSubject,
              HTMLPart: html,
              TextPart: `Ihre Buchung wurde aktualisiert. Neue Termin: ${bookingDate} um ${bookingTime}.`,
              ReplyTo: {
                Email: 'backstagefriseur@gmail.com',
                Name: 'Backstage Friseur Support',
              },
              Headers: {
                'X-Entity-Ref-ID': String(reservation._id),
              },
            },
          ],
        });

      const info = resp.body;
      const status = info?.Messages?.[0]?.Status;
      const firstTo = info?.Messages?.[0]?.To?.[0];

      this.log.info('Mailjet response received', {
        reservationId: reservation._id,
        recipientEmail: email,
        status,
        messageId: firstTo?.MessageID,
        messageUuid: firstTo?.MessageUUID,
        messageHref: firstTo?.MessageHref,
        fullResponse: JSON.stringify(info, null, 2),
      });

      if (status === 'success') {
        this.log.info('Booking update email sent successfully', {
          reservationId: reservation._id,
          recipientEmail: email,
          messageId: firstTo?.MessageID,
        });
        return true;
      } else {
        this.log.warn('Mailjet returned non-success status', {
          reservationId: reservation._id,
          recipientEmail: email,
          status,
          response: info,
        });
        return false;
      }
    } catch (err: any) {
      this.log.error('Error sending booking update email', {
        reservationId: reservation._id,
        email,
        error: {
          message: err?.message,
          stack: err?.stack,
          statusCode: err?.statusCode,
          statusText: err?.statusText,
          response: err?.response
            ? {
                status: err.response.status,
                statusText: err.response.statusText,
                data: err.response.data,
                body: err.response.body,
              }
            : undefined,
          body: err?.response?.body,
        },
      });

      // Log full error details for debugging
      if (err?.response?.body) {
        this.log.error('Mailjet error response body', {
          reservationId: reservation._id,
          email,
          errorBody: JSON.stringify(err.response.body, null, 2),
        });
      }

      // Don't throw - we don't want email failures to break reservation flow
      return false;
    }
  }

  public async sendCanceledReservationEmail(
    email: string,
    reservation: any,
  ): Promise<boolean> {
    try {
      this.log.info('Starting sendCanceledReservationEmail', {
        email,
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
        totalDuration: reservation.totalDuration,
        totalPrice: reservation.totalPrice,
        servicesCount: reservation.services?.length || 0,
      });

      // Validate input
      if (!email) {
        this.log.error('Email address is missing', {
          reservationId: reservation._id,
        });
        return false;
      }

      if (!reservation) {
        this.log.error('Reservation data is missing', { email });
        return false;
      }

      // Format date and time from reservation
      this.log.info('Formatting date and time', {
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
      });

      const startDate = new Date(reservation.startDateTime);
      if (isNaN(startDate.getTime())) {
        this.log.error('Invalid startDateTime', {
          reservationId: reservation._id,
          startDateTime: reservation.startDateTime,
        });
        return false;
      }

      const bookingTime = startDate.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const bookingDate = startDate.toLocaleDateString('de-DE', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });

      this.log.info('Date and time formatted', {
        reservationId: reservation._id,
        bookingTime,
        bookingDate,
      });

      // Format total duration
      const hours = Math.floor(reservation.totalDuration / 60);
      const minutes = reservation.totalDuration % 60;
      let totalDuration = '';
      if (hours > 0 && minutes > 0) {
        totalDuration = `${hours} Std. ${minutes} Min.`;
      } else if (hours > 0) {
        totalDuration = `${hours} Std.`;
      } else {
        totalDuration = `${minutes} Min.`;
      }

      this.log.info('Duration formatted', {
        reservationId: reservation._id,
        totalDuration,
        totalMinutes: reservation.totalDuration,
      });

      // Build services array for template
      this.log.info('Building services array', {
        reservationId: reservation._id,
        servicesCount: reservation.services?.length || 0,
      });

      const services = (reservation.services || []).map((serviceItem: any) => {
        const service = serviceItem.service;
        const serviceName = service?.name || 'Unknown Service';
        let details = '';

        // Add variant information if exists
        if (serviceItem.variantTitle) {
          details = serviceItem.variantTitle;
        }

        // Add duration if provided separately (fallback)
        if (!details && serviceItem.duration) {
          const serviceHours = Math.floor(serviceItem.duration / 60);
          const serviceMinutes = serviceItem.duration % 60;
          if (serviceHours > 0 && serviceMinutes > 0) {
            details = `${serviceHours} Std. ${serviceMinutes} Min.`;
          } else if (serviceHours > 0) {
            details = `${serviceHours} Std.`;
          } else {
            details = `${serviceMinutes} Min.`;
          }
        }

        return {
          name: serviceName,
          staffName: reservation.employee?.name || 'Unknown Staff',
          details: details,
          price: serviceItem.price,
        };
      });

      this.log.info('Services array built', {
        reservationId: reservation._id,
        services: services.map((s) => ({
          name: s.name,
          staffName: s.staffName,
          price: s.price,
        })),
      });

      // Render email template
      const templatePath = this.getTemplatePath('canceled-reservation.jade');
      this.log.info('Rendering email template', {
        reservationId: reservation._id,
        templatePath,
      });

      const html = await readFile({
        path: templatePath,
        context: {
          orderId: reservation._id,
          bookingTime,
          bookingDate,
          totalDuration,
          services,
          totalAmount: reservation.totalPrice,
        },
      });

      this.log.info('Email template rendered successfully', {
        reservationId: reservation._id,
        htmlLength: html?.length || 0,
      });

      // Send email via Mailjet
      this.log.info('Sending email via Mailjet', {
        reservationId: reservation._id,
        recipientEmail: email,
        fromEmail: 'noreply@backstagefriseur.at',
        subject: 'Ihre Buchung wurde storniert - Backstage Friseur',
      });

      // Add unique identifier to subject to prevent email threading
      const uniqueSubject = `Ihre Buchung wurde storniert - Backstage Friseur [${reservation._id}]`;

      const resp = await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: 'noreply@backstagefriseur.at',
                Name: 'Backstage Friseur',
              },
              To: [{ Email: email }],
              Subject: uniqueSubject,
              HTMLPart: html,
              TextPart: `Ihre Buchung für ${bookingDate} um ${bookingTime} wurde storniert.`,
              ReplyTo: {
                Email: 'backstagefriseur@gmail.com',
                Name: 'Backstage Friseur Support',
              },
              Headers: {
                'X-Entity-Ref-ID': String(reservation._id),
              },
            },
          ],
        });

      const info = resp.body;
      const status = info?.Messages?.[0]?.Status;
      const firstTo = info?.Messages?.[0]?.To?.[0];

      this.log.info('Mailjet response received', {
        reservationId: reservation._id,
        recipientEmail: email,
        status,
        messageId: firstTo?.MessageID,
        messageUuid: firstTo?.MessageUUID,
        messageHref: firstTo?.MessageHref,
        fullResponse: JSON.stringify(info, null, 2),
      });

      if (status === 'success') {
        this.log.info('Canceled reservation email sent successfully', {
          reservationId: reservation._id,
          recipientEmail: email,
          messageId: firstTo?.MessageID,
        });
        return true;
      } else {
        this.log.warn('Mailjet returned non-success status', {
          reservationId: reservation._id,
          recipientEmail: email,
          status,
          response: info,
        });
        return false;
      }
    } catch (err: any) {
      this.log.error('Error sending canceled reservation email', {
        reservationId: reservation._id,
        email,
        error: {
          message: err?.message,
          stack: err?.stack,
          statusCode: err?.statusCode,
          statusText: err?.statusText,
          response: err?.response
            ? {
                status: err.response.status,
                statusText: err.response.statusText,
                data: err.response.data,
                body: err.response.body,
              }
            : undefined,
          body: err?.response?.body,
        },
      });

      // Log full error details for debugging
      if (err?.response?.body) {
        this.log.error('Mailjet error response body', {
          reservationId: reservation._id,
          email,
          errorBody: JSON.stringify(err.response.body, null, 2),
        });
      }

      // Don't throw - we don't want email failures to break reservation flow
      return false;
    }
  }

  public async sendAdminUpdateNotification(
    email: string,
    reservation: any,
    oldReservation?: any,
  ): Promise<boolean> {
    try {
      this.log.info('Starting sendAdminUpdateNotification', {
        email,
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
        totalDuration: reservation.totalDuration,
        totalPrice: reservation.totalPrice,
        servicesCount: reservation.services?.length || 0,
      });

      // Validate input
      if (!email) {
        this.log.error('Email address is missing', {
          reservationId: reservation._id,
        });
        return false;
      }

      if (!reservation) {
        this.log.error('Reservation data is missing', { email });
        return false;
      }

      // Format date and time from reservation
      const startDate = new Date(reservation.startDateTime);
      if (isNaN(startDate.getTime())) {
        this.log.error('Invalid startDateTime', {
          reservationId: reservation._id,
          startDateTime: reservation.startDateTime,
        });
        return false;
      }

      const bookingTime = startDate.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const bookingDate = startDate.toLocaleDateString('de-DE', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });

      // Format total duration
      const hours = Math.floor(reservation.totalDuration / 60);
      const minutes = reservation.totalDuration % 60;
      let totalDuration = '';
      if (hours > 0 && minutes > 0) {
        totalDuration = `${hours} Std. ${minutes} Min.`;
      } else if (hours > 0) {
        totalDuration = `${hours} Std.`;
      } else {
        totalDuration = `${minutes} Min.`;
      }

      // Get customer data - always prioritize userInfo first (the data user entered)
      let customerName = 'Unbekannt';
      let customerEmail: string | undefined;
      let customerPhone: string | undefined;

      // Always try userInfo first (the data that user entered)
      if (reservation.userInfo) {
        customerName = reservation.userInfo.name || 'Unbekannt';
        customerEmail = reservation.userInfo.email;
        customerPhone = reservation.userInfo.phone;
      } else if (reservation.user) {
        // Fallback to user data only if userInfo doesn't exist
        const user = reservation.user as any;
        customerName = user.name || 'Unbekannt';
        customerEmail = user.email;
        customerPhone = user.phone;
      }

      // Get employee name
      const employeeName =
        (reservation.employee as any)?.name ||
        reservation.employee?.name ||
        'Unbekannt';

      // Build services array for template
      const services = (reservation.services || []).map((serviceItem: any) => {
        const service = serviceItem.service;
        const serviceName = service?.name || 'Unknown Service';
        let details = '';

        if (serviceItem.variantTitle) {
          details = serviceItem.variantTitle;
        }

        if (!details && serviceItem.duration) {
          const serviceHours = Math.floor(serviceItem.duration / 60);
          const serviceMinutes = serviceItem.duration % 60;
          if (serviceHours > 0 && serviceMinutes > 0) {
            details = `${serviceHours} Std. ${serviceMinutes} Min.`;
          } else if (serviceHours > 0) {
            details = `${serviceHours} Std.`;
          } else {
            details = `${serviceMinutes} Min.`;
          }
        }

        return {
          name: serviceName,
          details: details,
          price: serviceItem.price,
        };
      });

      // Get first service name for subject (short version)
      const firstServiceName =
        services && services.length > 0 ? services[0].name : 'Service';

      // Format previous time if reservation time changed
      let previousBookingTime: string | undefined;
      let previousBookingDate: string | undefined;
      let previousTotalDuration: string | undefined;
      if (
        oldReservation?.startDateTime &&
        new Date(oldReservation.startDateTime).getTime() !==
          new Date(reservation.startDateTime).getTime()
      ) {
        const prevStartDate = new Date(oldReservation.startDateTime);
        previousBookingTime = prevStartDate.toLocaleTimeString('de-DE', {
          hour: '2-digit',
          minute: '2-digit',
        });
        previousBookingDate = prevStartDate.toLocaleDateString('de-DE', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
        const prevHours = Math.floor((oldReservation.totalDuration || 0) / 60);
        const prevMinutes = (oldReservation.totalDuration || 0) % 60;
        if (prevHours > 0 && prevMinutes > 0) {
          previousTotalDuration = `${prevHours} Std. ${prevMinutes} Min.`;
        } else if (prevHours > 0) {
          previousTotalDuration = `${prevHours} Std.`;
        } else {
          previousTotalDuration = `${prevMinutes} Min.`;
        }
      }

      // Render email template
      const templatePath = this.getTemplatePath(
        'admin-reservation-update-notification.jade',
      );

      const html = await readFile({
        path: templatePath,
        context: {
          bookingTime,
          bookingDate,
          totalDuration,
          customerName,
          customerEmail,
          customerPhone,
          services,
          totalAmount: reservation.totalPrice,
          employeeName,
          previousBookingTime,
          previousBookingDate,
          previousTotalDuration,
        },
      });

      // Format subject for UPDATE: Reservierung aktualisiert {Datum}, {Uhrzeit} – {Kunde} – {Service kurz} – {Mitarbeiter} – {Preis}
      const formattedDate = startDate.toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
      });
      const formattedTime = startDate.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const formattedPrice = `${reservation.totalPrice} €`;
      const uniqueSubject = `Reservierung aktualisiert ${formattedDate}, ${formattedTime} – ${customerName} – ${firstServiceName} – ${employeeName} – ${formattedPrice}`;

      const resp = await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: 'noreply@backstagefriseur.at',
                Name: 'Backstage Friseur',
              },
              To: [{ Email: email }],
              Subject: uniqueSubject,
              HTMLPart: html,
              TextPart: `Eine Reservierung wurde aktualisiert am ${bookingDate} um ${bookingTime}.`,
              ReplyTo: {
                Email: 'backstagefriseur@gmail.com',
                Name: 'Backstage Friseur Support',
              },
              Headers: {
                'X-Entity-Ref-ID': String(reservation._id),
              },
            },
          ],
        });

      const info = resp.body;
      const status = info?.Messages?.[0]?.Status;
      const firstTo = info?.Messages?.[0]?.To?.[0];

      this.log.info('Mailjet response received', {
        reservationId: reservation._id,
        recipientEmail: email,
        status,
        messageId: firstTo?.MessageID,
        messageUuid: firstTo?.MessageUUID,
        messageHref: firstTo?.MessageHref,
      });

      if (status === 'success') {
        this.log.info('Admin update notification email sent successfully', {
          reservationId: reservation._id,
          recipientEmail: email,
          messageId: firstTo?.MessageID,
        });
        return true;
      } else {
        this.log.warn('Mailjet returned non-success status', {
          reservationId: reservation._id,
          recipientEmail: email,
          status,
          response: info,
        });
        return false;
      }
    } catch (err: any) {
      this.log.error('Error sending admin update notification email', {
        reservationId: reservation._id,
        email,
        error: {
          message: err?.message,
          stack: err?.stack,
          statusCode: err?.statusCode,
          statusText: err?.statusText,
          response: err?.response
            ? {
                status: err.response.status,
                statusText: err.response.statusText,
                data: err.response.data,
                body: err.response.body,
              }
            : undefined,
          body: err?.response?.body,
        },
      });

      if (err?.response?.body) {
        this.log.error('Mailjet error response body', {
          reservationId: reservation._id,
          email,
          errorBody: JSON.stringify(err.response.body, null, 2),
        });
      }

      return false;
    }
  }

  public async sendAdminCancellationNotification(
    email: string,
    reservation: any,
  ): Promise<boolean> {
    try {
      this.log.info('Starting sendAdminCancellationNotification', {
        email,
        reservationId: reservation._id,
        startDateTime: reservation.startDateTime,
        totalDuration: reservation.totalDuration,
        totalPrice: reservation.totalPrice,
        servicesCount: reservation.services?.length || 0,
      });

      // Validate input
      if (!email) {
        this.log.error('Email address is missing', {
          reservationId: reservation._id,
        });
        return false;
      }

      if (!reservation) {
        this.log.error('Reservation data is missing', { email });
        return false;
      }

      // Format date and time from reservation
      const startDate = new Date(reservation.startDateTime);
      if (isNaN(startDate.getTime())) {
        this.log.error('Invalid startDateTime', {
          reservationId: reservation._id,
          startDateTime: reservation.startDateTime,
        });
        return false;
      }

      const bookingTime = startDate.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const bookingDate = startDate.toLocaleDateString('de-DE', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });

      // Format total duration
      const hours = Math.floor(reservation.totalDuration / 60);
      const minutes = reservation.totalDuration % 60;
      let totalDuration = '';
      if (hours > 0 && minutes > 0) {
        totalDuration = `${hours} Std. ${minutes} Min.`;
      } else if (hours > 0) {
        totalDuration = `${hours} Std.`;
      } else {
        totalDuration = `${minutes} Min.`;
      }

      // Get customer data - always prioritize userInfo first (the data user entered)
      let customerName = 'Unbekannt';
      let customerEmail: string | undefined;
      let customerPhone: string | undefined;

      // Always try userInfo first (the data that user entered)
      if (reservation.userInfo) {
        customerName = reservation.userInfo.name || 'Unbekannt';
        customerEmail = reservation.userInfo.email;
        customerPhone = reservation.userInfo.phone;
      } else if (reservation.user) {
        // Fallback to user data only if userInfo doesn't exist
        const user = reservation.user as any;
        customerName = user.name || 'Unbekannt';
        customerEmail = user.email;
        customerPhone = user.phone;
      }

      // Get employee name
      const employeeName =
        (reservation.employee as any)?.name ||
        reservation.employee?.name ||
        'Unbekannt';

      // Build services array for template
      const services = (reservation.services || []).map((serviceItem: any) => {
        const service = serviceItem.service;
        const serviceName = service?.name || 'Unknown Service';
        let details = '';

        if (serviceItem.variantTitle) {
          details = serviceItem.variantTitle;
        }

        if (!details && serviceItem.duration) {
          const serviceHours = Math.floor(serviceItem.duration / 60);
          const serviceMinutes = serviceItem.duration % 60;
          if (serviceHours > 0 && serviceMinutes > 0) {
            details = `${serviceHours} Std. ${serviceMinutes} Min.`;
          } else if (serviceHours > 0) {
            details = `${serviceHours} Std.`;
          } else {
            details = `${serviceMinutes} Min.`;
          }
        }

        return {
          name: serviceName,
          details: details,
          price: serviceItem.price,
        };
      });

      // Get first service name for subject (short version)
      const firstServiceName =
        services && services.length > 0 ? services[0].name : 'Service';

      // Render email template
      const templatePath = this.getTemplatePath(
        'admin-reservation-cancellation-notification.jade',
      );

      const html = await readFile({
        path: templatePath,
        context: {
          bookingTime,
          bookingDate,
          totalDuration,
          customerName,
          customerEmail,
          customerPhone,
          services,
          totalAmount: reservation.totalPrice,
          employeeName,
        },
      });

      // Format subject for CANCELLATION: Reservierung storniert {Datum}, {Uhrzeit} – {Kunde} – {Service kurz} – {Mitarbeiter} – {Preis}
      const formattedDate = startDate.toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
      });
      const formattedTime = startDate.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const formattedPrice = `${reservation.totalPrice} €`;
      const uniqueSubject = `Reservierung storniert ${formattedDate}, ${formattedTime} – ${customerName} – ${firstServiceName} – ${employeeName} – ${formattedPrice}`;

      const resp = await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: 'noreply@backstagefriseur.at',
                Name: 'Backstage Friseur',
              },
              To: [{ Email: email }],
              Subject: uniqueSubject,
              HTMLPart: html,
              TextPart: `Eine Reservierung wurde storniert am ${bookingDate} um ${bookingTime}.`,
              ReplyTo: {
                Email: 'backstagefriseur@gmail.com',
                Name: 'Backstage Friseur Support',
              },
              Headers: {
                'X-Entity-Ref-ID': String(reservation._id),
              },
            },
          ],
        });

      const info = resp.body;
      const status = info?.Messages?.[0]?.Status;
      const firstTo = info?.Messages?.[0]?.To?.[0];

      this.log.info('Mailjet response received', {
        reservationId: reservation._id,
        recipientEmail: email,
        status,
        messageId: firstTo?.MessageID,
        messageUuid: firstTo?.MessageUUID,
        messageHref: firstTo?.MessageHref,
      });

      if (status === 'success') {
        this.log.info(
          'Admin cancellation notification email sent successfully',
          {
            reservationId: reservation._id,
            recipientEmail: email,
            messageId: firstTo?.MessageID,
          },
        );
        return true;
      } else {
        this.log.warn('Mailjet returned non-success status', {
          reservationId: reservation._id,
          recipientEmail: email,
          status,
          response: info,
        });
        return false;
      }
    } catch (err: any) {
      this.log.error('Error sending admin cancellation notification email', {
        reservationId: reservation._id,
        email,
        error: {
          message: err?.message,
          stack: err?.stack,
          statusCode: err?.statusCode,
          statusText: err?.statusText,
          response: err?.response
            ? {
                status: err.response.status,
                statusText: err.response.statusText,
                data: err.response.data,
                body: err.response.body,
              }
            : undefined,
          body: err?.response?.body,
        },
      });

      if (err?.response?.body) {
        this.log.error('Mailjet error response body', {
          reservationId: reservation._id,
          email,
          errorBody: JSON.stringify(err.response.body, null, 2),
        });
      }

      return false;
    }
  }
}
