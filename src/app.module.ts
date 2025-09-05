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
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => {
        const db = cfg.get('database') as ReturnType<typeof dbConfig>;
        const app = cfg.get('app') as ReturnType<typeof appConfig>;
        return {
          type: 'mysql',
          host: db.host,
          port: db.port,
          username: db.user,
          password: db.pass,
          database: db.name,
          entities: [User, PasswordReset],
          autoLoadEntities: true,
          synchronize: app.nodeEnv !== 'production', // true in dev, false in prod
        };
      },
    }),

    UserModule,
  ],
})
export class AppModule {}
