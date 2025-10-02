import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

import appConfig from './config/app.config';
import jwtConfig from './config/jwt.config';
import mongodbConfig from './config/mongodb.config';
import { envValidationSchema } from './config/validation';

import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [appConfig, jwtConfig, mongodbConfig],
      validationSchema: envValidationSchema,
    }),

    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => {
        const mongo = cfg.get('mongodb') as { uri: string; dbName: string };
        return {
          uri: mongo.uri,
          dbName: mongo.dbName,
        };
      },
    }),

    UserModule,
  ],
})
export class AppModule {}
