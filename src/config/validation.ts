// src/config/validation.ts
import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  APP_PORT: Joi.number().default(3000),

  // Accept mongodb / mongodb+srv and trim stray spaces
  MONGO_URI: Joi.string()
    .trim()
    .uri({ scheme: ['mongodb', 'mongodb+srv'] })
    .required(),
  MONGO_DB: Joi.string().trim().default('healthapp'),
  MONGO_SERVER_SELECTION_TIMEOUT_MS: Joi.number()
    .integer()
    .min(1000)
    .default(10000),
  MONGO_TLS_ALLOW_INVALID_CERTS: Joi.boolean().default(false),
  MONGO_TLS_ALLOW_INVALID_HOSTNAMES: Joi.boolean().default(false),

  MAIL_HOST: Joi.string().hostname().optional(),
  MAIL_PORT: Joi.number().integer().min(1).max(65535).optional(),
  MAIL_USER: Joi.string().optional(),
  MAIL_PASS: Joi.string().optional(),
  MAIL_FROM: Joi.string().optional(),
  MAIL_SECURE: Joi.boolean().optional(),

  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),
  JWT_ACCESS_TTL: Joi.string().default('15m'),
  JWT_REFRESH_TTL: Joi.string().default('7d'),
});
