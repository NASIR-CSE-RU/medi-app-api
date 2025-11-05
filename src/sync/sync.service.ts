import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { User } from '../user/schemas/user.schema';
import type { UserDocument, UserMethods } from '../user/schemas/user.schema';
import { SyncSnapshot, SyncSnapshotDocument } from './schemas/sync-snapshot.schema';
import { SyncPayloadDto } from './dto/sync-payload.dto';

interface UserLookupCriteria {
  id?: string;
  email?: string;
}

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

  private async resolveUser(criteria: UserLookupCriteria) {
    if (criteria.id) {
      if (!Types.ObjectId.isValid(criteria.id)) {
        throw new UnauthorizedException('Invalid user context');
      }
      const user = await this.users.findById(criteria.id);
      if (!user) throw new NotFoundException('User not found');
      return user;
    }

    if (criteria.email) {
      const user = await this.users.findOne({ email: criteria.email });
      if (!user) throw new NotFoundException('User not found');
      return user;
    }

    throw new UnauthorizedException('User context missing');
  }

  private buildSnapshotUpdate(payload: SyncPayloadDto) {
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

    return {
      medicines,
      doctors: payload.doctors ?? [],
      medicine_times: medicineTimes,
      medicine_taken: medicineTaken,
      user_family: payload.user_family ?? [],
      snapshot_date: payload.snapshot_date ? new Date(payload.snapshot_date) : undefined,
    };
  }

  private async persistSnapshot(user: UserDocument, payload: SyncPayloadDto) {
    const update = this.buildSnapshotUpdate(payload);

    const snapshot = await this.snapshots.findOneAndUpdate(
      { _id: user._id },
      { _id: user._id, ...update, last_synced_at: new Date() },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    return {
      message: 'Sync completed successfully.',
      synced_at: snapshot.last_synced_at,
      snapshot_id: snapshot._id,
    };
  }

  private async loadSnapshot(userId: Types.ObjectId) {
    const snapshot = await this.snapshots.findById(userId).lean();
    if (!snapshot) {
      throw new NotFoundException('No sync snapshot found for this user.');
    }

    return snapshot;
  }

  async sync(userId: string, payload: SyncPayloadDto) {
    const user = await this.resolveUser({ id: userId });
    return this.persistSnapshot(user, payload);
  }

  async syncByEmail(email: string, payload: SyncPayloadDto) {
    const user = await this.resolveUser({ email });
    return this.persistSnapshot(user, payload);
  }

  async fetchSnapshot(userId: string) {
    const user = await this.resolveUser({ id: userId });
    return this.loadSnapshot(user._id);
  }

  async fetchSnapshotByEmail(email: string) {
    const user = await this.resolveUser({ email });
    return this.loadSnapshot(user._id);
  }
}
