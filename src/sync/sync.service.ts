import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, type FilterQuery } from 'mongoose';

import { User } from '../user/schemas/user.schema';
import type { UserDocument, UserMethods } from '../user/schemas/user.schema';
import {
  FamilyMember,
  FamilyMemberDocument,
} from '../user/schemas/family-member.schema';
import {
  DocumentSnapshot,
  DocumentSnapshotDocument,
  UserDoctor,
  UserDoctorDocument,
  UserMedicine,
  UserMedicineDocument,
  UserMedicineTaken,
  UserMedicineTakenDocument,
  UserMedicineTime,
  UserMedicineTimeDocument,
} from './schemas/sync-snapshot.schema';
import { SyncPayloadDto } from './dto/sync-payload.dto';

interface UserLookupCriteria {
  id?: string;
  email?: string;
}

type WritableModel = Pick<Model<any>, 'deleteMany' | 'insertMany'>;

@Injectable()
export class SyncService {
  constructor(
    @InjectModel(User.name)
    private readonly users: Model<User, Record<string, never>, UserMethods>,
    @InjectModel(FamilyMember.name)
    private readonly familyMembers: Model<FamilyMemberDocument>,
    @InjectModel(UserMedicine.name)
    private readonly medicines: Model<UserMedicineDocument>,
    @InjectModel(UserDoctor.name)
    private readonly doctors: Model<UserDoctorDocument>,
    @InjectModel(UserMedicineTime.name)
    private readonly medicineTimes: Model<UserMedicineTimeDocument>,
    @InjectModel(UserMedicineTaken.name)
    private readonly medicineTaken: Model<UserMedicineTakenDocument>,
    @InjectModel(DocumentSnapshot.name)
    private readonly snapshots: Model<DocumentSnapshotDocument>,
  ) {}

  private coerceBoolean(
    value: number | boolean | null | undefined,
  ): boolean | null {
    if (value === null || value === undefined) return null;
    if (typeof value === 'boolean') return value;
    return value === 1;
  }

  private normalizePayloadId(value: unknown): string | null {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed.length ? trimmed : null;
    }

    if (value instanceof Types.ObjectId) {
      return value.toHexString();
    }

    if (typeof value === 'number' && !Number.isNaN(value)) {
      return value.toString();
    }

    return null;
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

  private normalizeMedicines(payload?: SyncPayloadDto['medicines']) {
    return (payload?.map((medicine) => ({
      ...medicine,
      is_everyday: this.coerceBoolean(medicine.is_everyday),
      isAlarm: this.coerceBoolean(medicine.isAlarm) ?? true,
    })) ?? []) as Record<string, unknown>[];
  }

  private normalizeMedicineTimes(payload?: SyncPayloadDto['medicine_times']) {
    return (payload?.map((time) => ({
      ...time,
      isNew: this.coerceBoolean(time.isNew),
    })) ?? []) as Record<string, unknown>[];
  }

  private normalizeMedicineTaken(payload?: SyncPayloadDto['medicine_taken']) {
    return (payload?.map((taken) => ({
      ...taken,
      is_taken: this.coerceBoolean(taken.is_taken) ?? false,
    })) ?? []) as Record<string, unknown>[];
  }

  private prepareMedicineDocuments(medicines?: SyncPayloadDto['medicines']) {
    const normalized = this.normalizeMedicines(medicines);
    const medicineMap = new Map<string, Types.ObjectId>();

    const docs = normalized.map((medicine) => {
      const { medId, userId_fk, ...rest } = medicine;
      const documentId = new Types.ObjectId();
      const mapKey = this.normalizePayloadId(medId);
      if (mapKey) {
        medicineMap.set(mapKey, documentId);
      }

      return {
        ...rest,
        _id: documentId,
      } as Record<string, unknown>;
    });

    return { medicines: docs, medicineMap };
  }

  private prepareMedicineTimeDocuments(
    medicineTimes: SyncPayloadDto['medicine_times'],
    medicineMap: Map<string, Types.ObjectId>,
  ) {
    const normalized = this.normalizeMedicineTimes(medicineTimes);
    const docs: Record<string, unknown>[] = [];
    const timeMap = new Map<string, Types.ObjectId>();

    normalized.forEach((time) => {
      const { timeId, medicineId_fk, id, ...rest } = time;
      const medicineKey = this.normalizePayloadId(medicineId_fk);
      if (!medicineKey) return;
      const medicineRef = medicineMap.get(medicineKey);
      if (!medicineRef) return;

      const documentId = new Types.ObjectId();
      const doc = {
        ...rest,
        _id: documentId,
        medicine: medicineRef,
      } as Record<string, unknown>;

      docs.push(doc);

      const timeKey = this.normalizePayloadId(timeId);
      if (timeKey) {
        timeMap.set(timeKey, documentId);
      }
    });

    return { medicineTimes: docs, timeMap };
  }

  private prepareMedicineTakenDocuments(
    takenPayload: SyncPayloadDto['medicine_taken'],
    medicineMap: Map<string, Types.ObjectId>,
    timeMap: Map<string, Types.ObjectId>,
  ) {
    const normalized = this.normalizeMedicineTaken(takenPayload);

    return normalized
      .map((taken) => {
        const { takenId, medicineId_fk, timeId_fk, ...rest } = taken;
        const medicineKey = this.normalizePayloadId(medicineId_fk);
        const timeKey = this.normalizePayloadId(timeId_fk);
        if (!medicineKey || !timeKey) return null;

        const medicineRef = medicineMap.get(medicineKey);
        const timeRef = timeMap.get(timeKey);
        if (!medicineRef || !timeRef) return null;

        return {
          ...rest,
          medicine: medicineRef,
          time: timeRef,
        } as Record<string, unknown>;
      })
      .filter((entry): entry is Record<string, unknown> => entry !== null);
  }

  private resolveSyncedAt(snapshotDate?: string) {
    if (!snapshotDate) return new Date();
    const parsed = new Date(snapshotDate);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  private async replaceCollection(
    model: WritableModel,
    userId: Types.ObjectId,
    records: ReadonlyArray<Record<string, unknown>>,
    documentName: string,
    syncedAt: Date,
  ) {
    const documents = records.map((record) => ({
      ...record,
      user: userId,
    }));

    await model.deleteMany({ user: userId } as FilterQuery<any>).exec();

    if (documents.length) {
      await model.insertMany(documents);
    }

    await this.snapshots.findOneAndUpdate(
      { user: userId, document_name: documentName },
      { user: userId, document_name: documentName, updated_at: syncedAt },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  private async persistCollections(
    user: UserDocument,
    payload: SyncPayloadDto,
  ) {
    const syncedAt = this.resolveSyncedAt(payload.snapshot_date);
    const operations: Promise<unknown>[] = [];
    let medicineMap: Map<string, Types.ObjectId> | undefined;
    let timeMap: Map<string, Types.ObjectId> | undefined;

    if (payload.medicines !== undefined) {
      const prepared = this.prepareMedicineDocuments(payload.medicines);
      medicineMap = prepared.medicineMap;
      operations.push(
        this.replaceCollection(
          this.medicines,
          user._id,
          prepared.medicines,
          'medicines',
          syncedAt,
        ),
      );
    }

    if (payload.doctors !== undefined) {
      const doctors = payload.doctors.map((doctor) => ({ ...doctor }));
      operations.push(
        this.replaceCollection(
          this.doctors,
          user._id,
          doctors,
          'doctors',
          syncedAt,
        ),
      );
    }

    if (payload.medicine_times !== undefined) {
      const prepared = this.prepareMedicineTimeDocuments(
        payload.medicine_times,
        medicineMap ?? new Map<string, Types.ObjectId>(),
      );
      timeMap = prepared.timeMap;
      operations.push(
        this.replaceCollection(
          this.medicineTimes,
          user._id,
          prepared.medicineTimes,
          'medicine_times',
          syncedAt,
        ),
      );
    }

    if (payload.medicine_taken !== undefined) {
      const prepared = this.prepareMedicineTakenDocuments(
        payload.medicine_taken,
        medicineMap ?? new Map<string, Types.ObjectId>(),
        timeMap ?? new Map<string, Types.ObjectId>(),
      );
      operations.push(
        this.replaceCollection(
          this.medicineTaken,
          user._id,
          prepared,
          'medicine_taken',
          syncedAt,
        ),
      );
    }

    if (!operations.length) {
      return {
        message: 'Nothing to sync.',
        synced_at: syncedAt,
        snapshot_id: user._id,
        data: await this.buildSnapshot(user._id),
      };
    }

    await Promise.all(operations);
    const snapshot = await this.buildSnapshot(user._id);

    return {
      message: 'Sync completed successfully.',
      synced_at: syncedAt,
      snapshot_id: user._id,
      data: snapshot,
    };
  }

  private extractRecord(
    record: Record<string, unknown>,
    options?: { keepTime?: boolean },
  ) {
    const keepTime = options?.keepTime ?? false;
    const clone: Record<string, unknown> = { ...record };
    const raw = {
      id: clone._id,
      user: clone.user,
      medicine: clone.medicine,
      time: clone.time,
    };

    delete clone._id;
    delete clone.__v;
    delete clone.createdAt;
    delete clone.updatedAt;
    delete clone.user;
    delete clone.medicine;
    if (!keepTime) {
      delete clone.time;
    }

    return { data: clone, raw };
  }

  private formatMedicines(records: ReadonlyArray<Record<string, unknown>>) {
    return records.map((record) => {
      const { data, raw } = this.extractRecord(record);
      const isAlarm =
        this.coerceBoolean(
          data.isAlarm as number | boolean | null | undefined,
        ) ?? true;
      const color = (data.color as number | null | undefined) ?? -11791;
      return {
        ...data,
        color,
        isAlarm,
        medId: this.stringifyObjectId(raw.id),
        userId_fk: this.stringifyObjectId(raw.user),
      };
    });
  }

  private formatDoctors(records: ReadonlyArray<Record<string, unknown>>) {
    return records.map((record) => {
      const { data, raw } = this.extractRecord(record);
      return {
        ...data,
        docId: this.stringifyObjectId(raw.id),
        userId_fk: this.stringifyObjectId(raw.user),
      };
    });
  }

  private formatMedicineTimes(records: ReadonlyArray<Record<string, unknown>>) {
    return records.map((record) => {
      const { data, raw } = this.extractRecord(record, { keepTime: true });
      return {
        ...data,
        timeId: this.stringifyObjectId(raw.id),
        medicineId_fk: this.stringifyObjectId(raw.medicine),
      };
    });
  }

  private formatMedicineTaken(records: ReadonlyArray<Record<string, unknown>>) {
    return records.map((record) => {
      const { data, raw } = this.extractRecord(record);
      return {
        ...data,
        takenId: this.stringifyObjectId(raw.id),
        medicineId_fk: this.stringifyObjectId(raw.medicine),
        timeId_fk: this.stringifyObjectId(raw.time),
      };
    });
  }

  private async formatFamilyMembersWithData(
    records: ReadonlyArray<Record<string, unknown>>,
  ) {
    if (!records.length) return [];

    const inviteeIds = records
      .map((record) => record.invitee)
      .filter(
        (invitee): invitee is Types.ObjectId =>
          invitee instanceof Types.ObjectId,
      );
    const emails = records
      .map((record) =>
        typeof record.email === 'string'
          ? record.email.trim().toLowerCase()
          : null,
      )
      .filter((email): email is string => Boolean(email));

    const orConditions: Record<string, unknown>[] = [];
    if (inviteeIds.length) {
      orConditions.push({ _id: { $in: inviteeIds } });
    }
    if (emails.length) {
      orConditions.push({ email: { $in: emails } });
    }

    let users: Array<{ _id: Types.ObjectId; email?: string | null }> = [];
    if (orConditions.length) {
      users = (await this.users
        .find({ $or: orConditions })
        .select('_id email')
        .lean()) as Array<{ _id: Types.ObjectId; email?: string | null }>;
    }

    const usersById = new Map(
      users.map((user) => [user._id.toHexString(), user]),
    );
    const usersByEmail = new Map<string, { _id: Types.ObjectId; email?: string | null }>();
    for (const user of users) {
      if (user.email) {
        usersByEmail.set(user.email.toLowerCase(), user);
      }
    }

    return Promise.all(
      records.map(async (record) => {
        const base = {
          ufId: this.stringifyObjectId(record._id),
          userId_fk: this.stringifyObjectId(record.user),
          name: record.name,
          email: record.email ?? null,
          status: record.status,
        };

        const invitee = record.invitee;
        let linkedUser: { _id: Types.ObjectId } | undefined;
        if (invitee instanceof Types.ObjectId) {
          linkedUser = usersById.get(invitee.toHexString());
        } else if (
          typeof invitee === 'string' &&
          Types.ObjectId.isValid(invitee)
        ) {
          linkedUser = usersById.get(invitee);
        }

        if (!linkedUser) {
          const emailKey =
            typeof record.email === 'string'
              ? record.email.trim().toLowerCase()
              : null;
          if (emailKey) {
            linkedUser = usersByEmail.get(emailKey);
          }
        }

        if (!linkedUser) {
          return { ...base, data: null };
        }

        const data = await this.buildSnapshotSafe(linkedUser._id);
        return { ...base, data };
      }),
    );
  }

  private stringifyObjectId(value: unknown) {
    if (value === undefined || value === null || typeof value === 'string') {
      return value ?? undefined;
    }

    if (value instanceof Types.ObjectId) {
      return value.toHexString();
    }

    return value;
  }

  private async buildSnapshot(
    userId: Types.ObjectId,
    options?: { includeFamilyMembers?: boolean },
  ) {
    const includeFamilyMembers = options?.includeFamilyMembers ?? true;
    const [
      medicines,
      doctors,
      medicineTimes,
      medicineTaken,
      snapshots,
      familyMembers,
    ] =
      await Promise.all([
        this.medicines.find({ user: userId }).lean(),
        this.doctors.find({ user: userId }).lean(),
        this.medicineTimes.find({ user: userId }).lean(),
        this.medicineTaken.find({ user: userId }).lean(),
        this.snapshots.find({ user: userId }).lean(),
        includeFamilyMembers
          ? this.familyMembers
              .find({ user: userId, status: 'verified' })
              .lean()
          : Promise.resolve([]),
      ]);

    if (!snapshots.length) {
      throw new NotFoundException('No sync snapshot found for this user.');
    }

    const snapshotDate = snapshots.reduce<Date | null>((latest, entry) => {
      if (!entry.updated_at) return latest;
      if (!latest) return entry.updated_at;
      return entry.updated_at > latest ? entry.updated_at : latest;
    }, null);

    const snapshot = {
      medicines: this.formatMedicines(medicines),
      doctors: this.formatDoctors(doctors),
      medicine_times: this.formatMedicineTimes(medicineTimes),
      medicine_taken: this.formatMedicineTaken(medicineTaken),
      snapshot_date: snapshotDate?.toISOString(),
    };

    if (includeFamilyMembers) {
      return {
        ...snapshot,
        'family-members': await this.formatFamilyMembersWithData(familyMembers),
      };
    }

    return snapshot;
  }

  private async buildSnapshotSafe(userId: Types.ObjectId) {
    try {
      return await this.buildSnapshot(userId, { includeFamilyMembers: false });
    } catch (error) {
      if (error instanceof NotFoundException) {
        return null;
      }
      throw error;
    }
  }

  async sync(userId: string, payload: SyncPayloadDto) {
    const user = await this.resolveUser({ id: userId });
    return this.persistCollections(user, payload);
  }

  async syncByEmail(email: string, payload: SyncPayloadDto) {
    const user = await this.resolveUser({ email });
    return this.persistCollections(user, payload);
  }

  async fetchSnapshot(userId: string) {
    const user = await this.resolveUser({ id: userId });
    return this.buildSnapshot(user._id);
  }

  async fetchSnapshotByEmail(email: string) {
    const user = await this.resolveUser({ email });
    return this.buildSnapshot(user._id);
  }

  async fetchSnapshotsInfo(criteria: UserLookupCriteria) {
    const user = await this.resolveUser(criteria);
    const snapshots = await this.snapshots.find({ user: user._id }).lean();

    return snapshots.map((snapshot) => ({
      document_name: snapshot.document_name,
      updated_at: snapshot.updated_at?.toISOString() ?? null,
    }));
  }
}
