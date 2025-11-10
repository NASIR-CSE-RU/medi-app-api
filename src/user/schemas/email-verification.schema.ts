// user/schemas/email-verification.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';

@Schema({ timestamps: { createdAt: 'created_at', updatedAt: false } })
export class EmailVerification {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  user: Types.ObjectId;

  @Prop({ required: true, maxlength: 128 })
  otp_hash: string;

  @Prop({ type: Date, required: true, index: true })
  expires_at: Date;

  @Prop({ type: Number, default: 0 })
  attempts: number;
}

export type EmailVerificationDocument = HydratedDocument<EmailVerification>;
export type EmailVerificationModel = Model<EmailVerification>;
export const EmailVerificationSchema =
  SchemaFactory.createForClass(EmailVerification);
