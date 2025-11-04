import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { User, UserSchema } from '../user/schemas/user.schema';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';
import { SyncSnapshot, SyncSnapshotSchema } from './schemas/sync-snapshot.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: SyncSnapshot.name, schema: SyncSnapshotSchema },
    ]),
    JwtModule.register({}),
  ],
  controllers: [SyncController],
  providers: [SyncService, JwtAuthGuard],
})
export class SyncModule {}
