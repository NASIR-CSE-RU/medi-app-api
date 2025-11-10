import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

type Transporter = nodemailer.Transporter | null;

@Injectable()
export class MailService {
  private transporter: Transporter = null;
  private readonly logger = new Logger(MailService.name);

  constructor() {
    if (this.isDevelopment()) {
      this.logger.warn(
        'Development mode detected; real emails will be skipped.',
      );
      return;
    }

    const host = process.env.MAIL_HOST;
    const port = process.env.MAIL_PORT
      ? Number(process.env.MAIL_PORT)
      : undefined;
    const user = process.env.MAIL_USER;
    const pass = process.env.MAIL_PASS;
    const secure =
      typeof process.env.MAIL_SECURE === 'string'
        ? ['1', 'true', 'yes', 'on'].includes(
            process.env.MAIL_SECURE.toLowerCase(),
          )
        : undefined;

    if (!host || !port) {
      this.logger.warn(
        'Mail transport not configured; emails will be logged instead.',
      );
      return;
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: secure ?? port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  async sendMail(options: nodemailer.SendMailOptions) {
    const from = process.env.MAIL_FROM || process.env.MAIL_USER;
    const payload = { ...options, from: options.from ?? from };

    if (!this.transporter) {
      const reason = this.isDevelopment()
        ? 'Development mode'
        : 'Mail transport not configured';
      this.logger.log(
        `${reason}. Subject "${payload.subject}" to ${payload.to}. Content: ${payload.text || payload.html}`,
      );
      return;
    }

    await this.transporter.sendMail(payload);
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
}
