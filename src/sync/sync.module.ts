import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FamilyMember, FamilyMemberSchema } from '../user/schemas/family-member.schema';
import { User, UserSchema } from '../user/schemas/user.schema';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';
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
} from './schemas/sync-snapshot.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: UserMedicine.name, schema: UserMedicineSchema },
      { name: UserDoctor.name, schema: UserDoctorSchema },
      { name: UserMedicineTime.name, schema: UserMedicineTimeSchema },
      { name: UserMedicineTaken.name, schema: UserMedicineTakenSchema },
      { name: DocumentSnapshot.name, schema: DocumentSnapshotSchema },
      { name: FamilyMember.name, schema: FamilyMemberSchema },
    ]),
    JwtModule.register({}),
  ],
  controllers: [SyncController],
  providers: [SyncService, JwtAuthGuard],
})
export class SyncModule {}
