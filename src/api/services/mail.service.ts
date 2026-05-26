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

    if (fs.existsSync(distPath)) {
      return distPath;
    }

    if (fs.existsSync(srcPath)) {
      return srcPath;
    }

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
        description_label: 'Click the button to reset your password.',
        confirm_account_label: 'Reset password',
      },
    });

    const message: any = {
      From: {
        Email: env.mailjet.fromEmail,
        Name: env.mailjet.fromName,
      },
      To: [{ Email: email }],
      Subject: 'Reset your password',
      HTMLPart: html,
      TextPart: 'Open the password reset link to set a new password.',
    };

    if (env.mailjet.replyToEmail) {
      message.ReplyTo = {
        Email: env.mailjet.replyToEmail,
        Name: env.mailjet.replyToName,
      };
    }

    await this.mailjet.post('send', { version: 'v3.1' }).request({
      Messages: [message],
    });

    return true;
  }
}
