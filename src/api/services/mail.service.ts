import path from 'path';

import { Ref } from '@typegoose/typegoose';
import mailjet from 'node-mailjet';
import { Service } from 'typedi';

import { User } from 'api/models/user.model';
import { env } from 'env';
import { readFile } from 'utils/readFile';

@Service()
export class MailSerivce {
  mailjet: any;
  constructor() {
    this.mailjet = mailjet.connect(env.mailjet.apiKey, env.mailjet.apiSecret);
  }

  public async sendForgotPasswordEmail(email: string, userId: Ref<User>) {
    const html = await readFile({
      path: path.join('src/utils/mail/templates/forgot-password.jade'),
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
                Email: 'djordje.stankovic.priv@gmail.com',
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
    // Format date and time from reservation
    const startDate = new Date(reservation.startDateTime);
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

    // Build services array for template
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

    // Get email from user or userInfo
    const recipientEmail = email;

    const html = await readFile({
      path: path.join('src/utils/mail/templates/booking-confirmation.jade'),
      context: {
        orderId: reservation._id,
        bookingTime,
        bookingDate,
        totalDuration,
        services,
        totalAmount: reservation.totalPrice,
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
              To: [{ Email: recipientEmail }],
              Subject: 'Ihre Buchungsbestätigung - Backstage Friseur',
              HTMLPart: html,
              TextPart: `Ihre Buchung ist am ${bookingDate} um ${bookingTime} bestätigt.`,
              ReplyTo: {
                Email: 'info@backstagefriseur.at',
                Name: 'Backstage Friseur Support',
              },
            },
          ],
        });

      const info = resp.body;
      console.log('Reservation email sent:', {
        status: info?.Messages?.[0]?.Status,
        email: info?.Messages?.[0]?.To?.[0]?.Email,
      });

      return true;
    } catch (err: any) {
      console.error('Error sending reservation email:', {
        statusCode: err?.statusCode,
        body: err?.response?.body,
        message: err?.message,
      });
      // Don't throw - we don't want email failures to break reservation flow
      return false;
    }
  }
}
