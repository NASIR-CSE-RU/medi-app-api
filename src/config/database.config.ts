import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: parseInt(process.env.DB_PORT ?? '3366', 10),
  user: process.env.DB_USER ?? 'appuser',
  pass: process.env.DB_PASS ?? 'apppass',
  name: process.env.DB_NAME ?? 'healthapp',
}));
