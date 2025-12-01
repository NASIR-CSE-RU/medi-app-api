import axios from 'axios';
import { Logger } from '@nestjs/common';
import {
  IPayload,
  MailProvider,
} from './mail-provider.interface';

export class ZohoMailService implements MailProvider {
  private readonly baseUrl =
    process.env.ZOHO_BASE?.replace(/\/$/, '') || 'https://mail.zoho.com';
  private readonly accountsBase =
    process.env.ZOHO_ACCOUNTS_BASE?.replace(/\/$/, '') ||
    'https://accounts.zoho.com';
  private readonly accountId = process.env.ZOHO_ACCOUNT_ID;
  private accessToken = process.env.ZOHO_ACCESS_TOKEN ?? null;
  private fromAddress = process.env.ZOHO_MAIL_FROM
  private tokenExpiresAt?: number;

  constructor(private readonly logger: Logger) {}

  async sendEmail(payload: IPayload) {
    
    const token = await this.getAccessToken();

    const body = {
      fromAddress: this.fromAddress,
      toAddress: payload.to,
      subject: payload.subject ?? '',
      mailFormat: payload.html ? 'html' : 'text',
      content: payload.html ?? payload.text,
    };

    const url = `${this.baseUrl}/api/accounts/${this.accountId}/messages`;
    try {
      await axios.post(url, body, {
        headers: {
          Authorization: `Zoho-oauthtoken ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error ?? 'Unknown');
      this.logger.error(`Failed to send email via Zoho Mail: ${message}`);
      throw error;
    }
  }

  

  private async getAccessToken(): Promise<string> {
    if (!this.accountId) {
      this.logger.warn(
        'ZOHO_ACCOUNT_ID not set; emails will be logged instead of sent.',
      );
      throw new Error('Zoho account ID missing');
    }

    if (this.accessToken && !this.isTokenExpired()) {
      return this.accessToken;
    }

    const clientId = process.env.ZOHO_CLIENT_ID;
    const clientSecret = process.env.ZOHO_CLIENT_SECRET;
    const refreshToken = process.env.ZOHO_REFRESH_TOKEN;

    if (!clientId || !clientSecret || !refreshToken) {
      this.logger.warn(
        'Zoho Mail not fully configured; emails will be logged instead.',
      );
      throw new Error('Zoho OAuth configuration missing');
    }

    const tokenUrl = `${this.accountsBase}/oauth/v2/token`;
    const payload = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });

    try {
      const response = await axios.post(tokenUrl, payload, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      const data = response.data as {
        access_token?: unknown;
        expires_in?: unknown;
      };

      const accessToken = data?.access_token;
      const expiresIn = data?.expires_in;

      if (typeof accessToken !== 'string' || accessToken.length === 0) {
        throw new Error('Zoho token response missing access_token');
      }

      this.accessToken = accessToken;

      if (typeof expiresIn === 'number') {
        this.tokenExpiresAt = Date.now() + Math.max(expiresIn - 30, 0) * 1000;
      } else {
        this.tokenExpiresAt = undefined;
      }

      return accessToken;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error ?? 'Unknown');
      this.logger.error(`Failed to refresh Zoho access token: ${message}`);
      throw error;
    }
  }

  private isTokenExpired() {
    if (!this.tokenExpiresAt) {
      return false;
    }

    return Date.now() >= this.tokenExpiresAt;
  }
}
