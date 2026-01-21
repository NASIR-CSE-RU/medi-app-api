import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

const userRef = {
  type: Types.ObjectId,
  ref: 'User',
  required: true,
  index: true,
};

@Schema({ collection: 'medicines', timestamps: true })
export class UserMedicine {
  @Prop(userRef)
  user: Types.ObjectId;

  @Prop({ required: true })
  name: string;

  @Prop() start_date?: string | null;

  @Prop({ required: true })
  duration_days: string;

  @Prop() duration_days_type?: string | null;

  @Prop() is_everyday?: boolean | null;

  @Prop() days_of_week?: string | null;

  @Prop() taken_way?: string | null;

  @Prop() note?: string | null;

  @Prop() color?: number | null;

  @Prop({ default: true }) isAlarm?: boolean | null;
}

export type UserMedicineDocument = HydratedDocument<UserMedicine>;
export const UserMedicineSchema = SchemaFactory.createForClass(UserMedicine);

@Schema({ collection: 'doctors', timestamps: true })
export class UserDoctor {
  @Prop(userRef)
  user: Types.ObjectId;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  speciality: string;

  @Prop() hospitalName?: string | null;

  @Prop() phone?: string | null;

  @Prop() nextAppointment?: string | null;
}

export type UserDoctorDocument = HydratedDocument<UserDoctor>;
export const UserDoctorSchema = SchemaFactory.createForClass(UserDoctor);

@Schema({ collection: 'medicine_times', timestamps: true })
export class UserMedicineTime {
  @Prop(userRef)
  user: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: UserMedicine.name, index: true })
  medicine?: Types.ObjectId;

  @Prop({ required: true })
  time: string;

  @Prop() dose?: string | null;

  @Prop() isNew?: boolean | null;
}

export type UserMedicineTimeDocument = HydratedDocument<UserMedicineTime>;
export const UserMedicineTimeSchema =
  SchemaFactory.createForClass(UserMedicineTime);

@Schema({ collection: 'medicine_taken', timestamps: true })
export class UserMedicineTaken {
  @Prop(userRef)
  user: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: UserMedicine.name })
  medicine?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: UserMedicineTime.name })
  time?: Types.ObjectId;

  @Prop({ required: true })
  date: string;

  @Prop({ required: true })
  is_taken: boolean;

  @Prop() taken_at?: string | null;
}

export type UserMedicineTakenDocument = HydratedDocument<UserMedicineTaken>;
export const UserMedicineTakenSchema =
  SchemaFactory.createForClass(UserMedicineTaken);

@Schema({ collection: 'snapshots' })
export class DocumentSnapshot {
  @Prop(userRef)
  user: Types.ObjectId;

  @Prop({ required: true })
  document_name: string;

  @Prop({ type: Date, default: () => new Date() })
  updated_at: Date;
}

export type DocumentSnapshotDocument = HydratedDocument<DocumentSnapshot>;
export const DocumentSnapshotSchema =
  SchemaFactory.createForClass(DocumentSnapshot);
DocumentSnapshotSchema.index({ user: 1, document_name: 1 }, { unique: true });
