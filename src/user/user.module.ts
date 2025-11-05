// user/user.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { User, UserSchema } from './schemas/user.schema';
import { PasswordReset, PasswordResetSchema } from './schemas/password-reset.schema';
import { EmailVerification, EmailVerificationSchema } from './schemas/email-verification.schema';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { MailService } from '../mail/mail.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: PasswordReset.name, schema: PasswordResetSchema },
      { name: EmailVerification.name, schema: EmailVerificationSchema },
    ]),
    JwtModule.register({}),
  ],
  controllers: [UserController],
  providers: [UserService, MailService, JwtAuthGuard],
})
export class UserModule {}
