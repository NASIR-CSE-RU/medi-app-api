import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ timestamps: { createdAt: 'created_at' } })
export class PasswordResetOtp {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  user: Types.ObjectId;

  @Prop({ required: true })
  otp_hash: string;

  @Prop({ type: Date, required: true })
  expires_at: Date;

  @Prop({ type: Number, default: 0 })
  attempts: number;
}

export type PasswordResetOtpDocument = HydratedDocument<PasswordResetOtp>;
export const PasswordResetOtpSchema =
  SchemaFactory.createForClass(PasswordResetOtp);
