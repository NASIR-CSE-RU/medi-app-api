import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

import appConfig from './config/app.config';
import jwtConfig from './config/jwt.config';
import mongodbConfig from './config/mongodb.config';
import { envValidationSchema } from './config/validation';

import { UserModule } from './user/user.module';
import { SyncModule } from './sync/sync.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [appConfig, jwtConfig, mongodbConfig],
      validationSchema: envValidationSchema,
    }),

    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => {
        const mongo = cfg.get<{
          uri: string;
          dbName: string;
          options?: Record<string, unknown>;
        }>('mongodb');

        if (!mongo) {
          throw new Error('MongoDB configuration is not available');
        }

        return {
          uri: mongo.uri,
          dbName: mongo.dbName,
          ...(mongo.options ?? {}),
        };
      },
    }),

    UserModule,
    SyncModule,
  ],
})
export class AppModule {}
