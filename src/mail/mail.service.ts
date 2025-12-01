import { Injectable, Logger } from '@nestjs/common';
import { IPayload, MailProvider } from './providers/mail-provider.interface';
import { ZohoMailService } from './providers/zoho-mail.service';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly provider: MailProvider;

  constructor() {
    this.provider = this.createProvider();
  }

  async sendMail(payload: IPayload) {

    if (this.isDevelopment()) {
      this.logMail(
        'Development mode',
        payload.text,
        payload.subject,
        payload.to,
      );
      return;
    }

    await this.provider.sendEmail(payload);
  }

  async sendRegistrationOtp(email: string, otp: string, name?: string) {
    const subject = 'Your Pilmedic verification code';
    const greeting = name ? `Hi ${name},` : 'Hello,';
    const text = `${greeting}

Use the verification code below to finish setting up your Pilmedic account.

${otp}

This code expires in 10 minutes.

If you did not request this, you can safely ignore this email.`;

    const html = `<p>${greeting}</p>
<p>Use the verification code below to finish setting up your Pilmedic account.</p>
<p style="font-size:24px;font-weight:bold;letter-spacing:4px;">${otp}</p>
<p>This code expires in 10 minutes.</p>
<p>If you did not request this, you can safely ignore this email.</p>`;

    await this.sendMail({
      to: email,
      subject,
      text,
      html,
    });
  }

  async sendPasswordResetOtp(email: string, otp: string, name?: string) {
    const subject = 'Your Pilmedic password reset code';
    const greeting = name ? `Hi ${name},` : 'Hello,';
    const text = `${greeting}

Use the verification code below to reset your Pilmedic password.

${otp}

This code expires in 10 minutes.

If you did not request this, you can safely ignore this email.`;

    const html = `<p>${greeting}</p>
<p>Use the verification code below to reset your Pilmedic password.</p>
<p style="font-size:24px;font-weight:bold;letter-spacing:4px;">${otp}</p>
<p>This code expires in 10 minutes.</p>
<p>If you did not request this, you can ignore this email.</p>`;

    await this.sendMail({
      to: email,
      subject,
      text,
      html,
    });
  }

  async sendFamilyMemberOtp(
    email: string,
    otp: string,
    inviterName?: string,
    inviteeName?: string,
  ) {
    const subject = 'Verify your Pilmedic family link';
    const inviter = inviterName ? ` from ${inviterName}` : '';
    const greeting = inviteeName ? `Hi ${inviteeName},` : 'Hello,';
    const text = `${greeting}

You have been added${inviter} as a family member on Pilmedic. Enter the code below in the app to confirm.

${otp}

This code expires in 10 minutes. If you did not expect this email, you can ignore it.`;

    const html = `<p>${greeting}</p>
<p>You have been added${inviter} as a family member on Pilmedic. Enter the code below in the app to confirm.</p>
<p style="font-size:24px;font-weight:bold;letter-spacing:4px;">${otp}</p>
<p>This code expires in 10 minutes.</p>
<p>If you did not expect this email, you can ignore it.</p>`;

    await this.sendMail({
      to: email,
      subject,
      text,
      html,
    });
  }

  private isDevelopment() {
    return process.env.NODE_ENV?.toLowerCase() === 'development';
  }

  private logMail(
    reason: string,
    content: unknown,
    subject?: string,
    to?: string,
  ) {
    this.logger.log(
      `${reason}. Subject "${subject ?? ''}" to ${to}. Content: ${content}`,
    );
  }

  private createProvider(): MailProvider {
    const provider = (process.env.MAIL_PROVIDER || '').toLowerCase();
    switch (provider) {
      case 'zoho':
      default:
        return new ZohoMailService(this.logger);
    }
  }

}
