// user/user.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { User, UserSchema } from './schemas/user.schema';
import {
  PasswordReset,
  PasswordResetSchema,
} from './schemas/password-reset.schema';
import {
  PasswordResetOtp,
  PasswordResetOtpSchema,
} from './schemas/password-reset-otp.schema';
import {
  EmailVerification,
  EmailVerificationSchema,
} from './schemas/email-verification.schema';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { MailService } from '../mail/mail.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  DocumentSnapshot,
  DocumentSnapshotSchema,
  UserDoctor,
  UserDoctorSchema,
  UserMedicine,
  UserMedicineSchema,
  UserMedicineTaken,
  UserMedicineTakenSchema,
  UserMedicineTime,
  UserMedicineTimeSchema,
} from '../sync/schemas/sync-snapshot.schema';
import {
  FamilyMember,
  FamilyMemberSchema,
} from './schemas/family-member.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: PasswordReset.name, schema: PasswordResetSchema },
      { name: PasswordResetOtp.name, schema: PasswordResetOtpSchema },
      { name: EmailVerification.name, schema: EmailVerificationSchema },
      { name: FamilyMember.name, schema: FamilyMemberSchema },
      { name: UserMedicine.name, schema: UserMedicineSchema },
      { name: UserDoctor.name, schema: UserDoctorSchema },
      { name: UserMedicineTime.name, schema: UserMedicineTimeSchema },
      { name: UserMedicineTaken.name, schema: UserMedicineTakenSchema },
      { name: DocumentSnapshot.name, schema: DocumentSnapshotSchema },
    ]),
    JwtModule.register({}),
  ],
  controllers: [UserController],
  providers: [UserService, MailService, JwtAuthGuard],
})
export class UserModule {}
