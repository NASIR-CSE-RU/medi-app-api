import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { User } from './user.schema';

export type FamilyMemberStatus = 'pending' | 'verified';

@Schema({
  collection: 'user_family',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class FamilyMember {
  @Prop({ type: Types.ObjectId, ref: User.name, required: true, index: true })
  user: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: User.name, default: null })
  invitee?: Types.ObjectId | null;

  @Prop({ required: true, maxlength: 120 })
  name: string;

  @Prop({ required: true, maxlength: 191 })
  email: string;

  @Prop({ default: null })
  image?: string | null;

  @Prop({ type: String, enum: ['pending', 'verified'], default: 'pending' })
  status: FamilyMemberStatus;

  @Prop({ select: false, default: null })
  otp_hash?: string | null;

  @Prop({ type: Date, select: false, default: null })
  otp_expires_at?: Date | null;

  @Prop({ type: Number, select: false, default: 0 })
  otp_attempts?: number;
}

export type FamilyMemberDocument = HydratedDocument<FamilyMember>;

export const FamilyMemberSchema = SchemaFactory.createForClass(FamilyMember);

FamilyMemberSchema.index(
  { user: 1, email: 1 },
  { unique: true, name: 'user_email_unique' },
);
