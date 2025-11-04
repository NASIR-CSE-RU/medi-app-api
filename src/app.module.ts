import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import appConfig from './config/app.config';
import dbConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import { envValidationSchema } from './config/validation';

import { User } from './user/entities/user.entity';
import { PasswordReset } from './user/entities/password-reset.entity';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [appConfig, dbConfig, jwtConfig],
      validationSchema: envValidationSchema,
    }),

    TypeOrmModule.forRootAsync({
      // 👇 this was missing before and caused the TypeOrm TS error
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => {
        const db = cfg.get<ReturnType<typeof dbConfig>>('database');
        const app = cfg.get<ReturnType<typeof appConfig>>('app');

        if (!db || !app) {
          throw new Error('Database or app config not loaded');
        }

        return {
          type: 'mysql' as const,
          host: db.host,
          port: db.port,
          username: db.user,
          password: db.pass,
          database: db.name,
          entities: [User, PasswordReset],
          autoLoadEntities: true,
          // true in dev, false in prod
          synchronize: app.nodeEnv !== 'production',
        };
      },
    }),

    UserModule,
  ],
})
export class AppModule {}

