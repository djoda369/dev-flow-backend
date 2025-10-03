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
    await this.mailjet.post('send', { version: 'v3.1' }).request({
      Messages: [
        {
          From: {
            Email: 'djordje.stankovic.priv@gmail.com',
            Name: 'Backstage Friseur',
          },
          To: [
            {
              Email: email,
            },
          ],
          Subject: 'User Invitation',
          HTMLPart: html,
        },
      ],
    });

    return true;
  }
}
