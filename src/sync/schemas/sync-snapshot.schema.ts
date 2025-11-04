import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ _id: false })
export class DeviceUser {
  @Prop({ required: true })
  userId: number;

  @Prop({ required: true })
  name: string;

  @Prop() image?: string | null;

  @Prop() coverImage?: string | null;

  @Prop({ required: true })
  email: string;

  @Prop() gender?: string | null;

  @Prop() bloodGroup?: string | null;

  @Prop() language?: string | null;

  @Prop() birthday?: string | null;

  @Prop({ required: true })
  active: boolean;

  @Prop({ required: true })
  isPrimary: boolean;
}

const DeviceUserSchema = SchemaFactory.createForClass(DeviceUser);

@Schema({ _id: false })
export class SyncedMedicine {
  @Prop({ required: true })
  medId: number;

  @Prop({ required: true })
  userId_fk: number;

  @Prop({ required: true })
  name: string;

  @Prop() image?: string | null;

  @Prop() start_date?: string | null;

  @Prop({ required: true })
  duration_days: string;

  @Prop() duration_days_type?: string | null;

  @Prop() is_everyday?: boolean | null;

  @Prop() days_of_week?: string | null;

  @Prop() taken_way?: string | null;

  @Prop() note?: string | null;
}

const SyncedMedicineSchema = SchemaFactory.createForClass(SyncedMedicine);

@Schema({ _id: false })
export class SyncedDoctor {
  @Prop({ required: true })
  docId: number;

  @Prop({ required: true })
  userId_fk: number;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  speciality: string;

  @Prop() hospitalName?: string | null;

  @Prop() phone?: string | null;

  @Prop() nextAppointment?: string | null;
}

const SyncedDoctorSchema = SchemaFactory.createForClass(SyncedDoctor);

@Schema({ _id: false })
export class SyncedMedicineTime {
  @Prop({ required: true })
  id: string;

  @Prop({ required: true })
  timeId: number;

  @Prop({ required: true })
  medicineId_fk: number;

  @Prop({ required: true })
  time: string;

  @Prop() dose?: string | null;

  @Prop() isNew?: boolean | null;
}

const SyncedMedicineTimeSchema = SchemaFactory.createForClass(SyncedMedicineTime);

@Schema({ _id: false })
export class SyncedMedicineTaken {
  @Prop({ required: true })
  takenId: number;

  @Prop({ required: true })
  medicineId_fk: number;

  @Prop({ required: true })
  timeId_fk: number;

  @Prop({ required: true })
  date: string;

  @Prop({ required: true })
  is_taken: boolean;

  @Prop() taken_at?: string | null;
}

const SyncedMedicineTakenSchema = SchemaFactory.createForClass(SyncedMedicineTaken);

@Schema({ _id: false })
export class SyncedFamilyMember {
  @Prop({ required: true })
  ufId: number;

  @Prop({ required: true })
  userId_fk: number;

  @Prop({ required: true })
  name: string;

  @Prop() email?: string | null;

  @Prop() image?: string | null;

  @Prop({ required: true })
  status: string;
}

const SyncedFamilyMemberSchema = SchemaFactory.createForClass(SyncedFamilyMember);

@Schema({ _id: false })
export class AndroidMetadata {
  @Prop({ required: true })
  locale: string;
}

const AndroidMetadataSchema = SchemaFactory.createForClass(AndroidMetadata);

@Schema({ timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } })
export class SyncSnapshot {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  _id: Types.ObjectId;

  @Prop({ type: [DeviceUserSchema], default: [] })
  users: DeviceUser[];

  @Prop({ type: [SyncedMedicineSchema], default: [] })
  medicines: SyncedMedicine[];

  @Prop({ type: [SyncedDoctorSchema], default: [] })
  doctors: SyncedDoctor[];

  @Prop({ type: [SyncedMedicineTimeSchema], default: [] })
  medicine_times: SyncedMedicineTime[];

  @Prop({ type: [SyncedMedicineTakenSchema], default: [] })
  medicine_taken: SyncedMedicineTaken[];

  @Prop({ type: [SyncedFamilyMemberSchema], default: [] })
  user_family: SyncedFamilyMember[];

  @Prop({ type: [AndroidMetadataSchema], default: [] })
  android_metadata: AndroidMetadata[];

  @Prop()
  snapshot_date?: Date;

  @Prop({ type: Date, default: () => new Date(), index: true })
  last_synced_at: Date;
}

export type SyncSnapshotDocument = HydratedDocument<SyncSnapshot>;
export const SyncSnapshotSchema = SchemaFactory.createForClass(SyncSnapshot);
