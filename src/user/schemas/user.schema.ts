// src/user/schemas/user.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model } from 'mongoose'; // 👈 add Model
import * as bcrypt from 'bcryptjs';

@Schema({ timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } })
export class User {
  @Prop({ required: true, maxlength: 120 }) name: string;
  @Prop({ required: true, unique: true, index: true, maxlength: 191 })
  email: string;
  @Prop({ required: true, select: false }) password_hash: string;
  @Prop({ default: false }) email_verified: boolean;
  @Prop({ type: Date }) email_verified_at?: Date;
  @Prop({ default: null }) image?: string | null;
  @Prop({ default: null }) coverImage?: string | null;
  @Prop({ default: null }) gender?: string | null;
  @Prop({ default: null }) bloodGroup?: string | null;
  @Prop({ default: null }) language?: string | null;
  @Prop({ default: null }) birthday?: string | null;
  @Prop({ type: Boolean, default: true }) active?: boolean;
  @Prop({ type: Boolean, default: true }) isPrimary?: boolean;
}

export interface UserMethods {
  setPassword(raw: string): Promise<void>;
  comparePassword(raw: string): Promise<boolean>;
}

export type UserDocument = HydratedDocument<User, UserMethods>;
export type UserModel = Model<User, {}, UserMethods>;

export const UserSchema = SchemaFactory.createForClass(User);

UserSchema.methods.setPassword = async function (
  this: UserDocument,
  raw: string,
) {
  const salt = await bcrypt.genSalt(10);
  this.password_hash = await bcrypt.hash(raw, salt);
};

UserSchema.methods.comparePassword = function (
  this: UserDocument,
  raw: string,
) {
  return bcrypt.compare(raw, this.password_hash);
};
