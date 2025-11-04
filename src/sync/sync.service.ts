import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { User } from '../user/schemas/user.schema';
import type { UserMethods } from '../user/schemas/user.schema';
import { SyncSnapshot, SyncSnapshotDocument } from './schemas/sync-snapshot.schema';
import { SyncPayloadDto } from './dto/sync-payload.dto';

@Injectable()
export class SyncService {
  constructor(
    @InjectModel(User.name)
    private readonly users: Model<User, {}, UserMethods>,
    @InjectModel(SyncSnapshot.name)
    private readonly snapshots: Model<SyncSnapshotDocument>,
  ) {}

  private coerceBoolean(value: number | boolean | null | undefined): boolean | null {
    if (value === null || value === undefined) return null;
    if (typeof value === 'boolean') return value;
    return value === 1;
  }

  async sync(userId: string, payload: SyncPayloadDto) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new UnauthorizedException('Invalid user context');
    }

    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const mappedUsers =
      payload.users?.map((profile) => ({
        ...profile,
        active: this.coerceBoolean(profile.active) ?? false,
        isPrimary: this.coerceBoolean(profile.isPrimary) ?? false,
      })) ?? [];

    const medicines =
      payload.medicines?.map((medicine) => ({
        ...medicine,
        is_everyday: this.coerceBoolean(medicine.is_everyday),
      })) ?? [];

    const medicineTimes =
      payload.medicine_times?.map((time) => ({
        ...time,
        isNew: this.coerceBoolean(time.isNew),
      })) ?? [];

    const medicineTaken =
      payload.medicine_taken?.map((taken) => ({
        ...taken,
        is_taken: this.coerceBoolean(taken.is_taken) ?? false,
      })) ?? [];

    const payloadSnapshotDate = payload.snapshot_date ? new Date(payload.snapshot_date) : undefined;

    const snapshot = await this.snapshots.findOneAndUpdate(
      { _id: user._id },
      {
        _id: user._id,
        users: mappedUsers,
        medicines,
        doctors: payload.doctors ?? [],
        medicine_times: medicineTimes,
        medicine_taken: medicineTaken,
        user_family: payload.user_family ?? [],
        android_metadata: payload.android_metadata ?? [],
        snapshot_date: payloadSnapshotDate ?? undefined,
        last_synced_at: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    return {
      message: 'Sync completed successfully.',
      synced_at: snapshot.last_synced_at,
      snapshot_id: snapshot._id,
    };
  }

  async fetchSnapshot(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new UnauthorizedException('Invalid user context');
    }

    const objectId = new Types.ObjectId(userId);
    const snapshot = await this.snapshots.findById(objectId).lean();

    if (!snapshot) {
      throw new NotFoundException('No sync snapshot found for this user.');
    }

    return snapshot;
  }
}
