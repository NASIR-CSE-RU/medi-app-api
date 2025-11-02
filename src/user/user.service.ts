// user/user.service.ts
import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model, Types } from 'mongoose';
import { createHash, randomBytes, randomInt } from 'crypto';

import { User } from './schemas/user.schema';
import type { UserDocument, UserMethods } from './schemas/user.schema';
import { PasswordReset, PasswordResetDocument } from './schemas/password-reset.schema';
import { EmailVerification } from './schemas/email-verification.schema';
import type { EmailVerificationModel } from './schemas/email-verification.schema';
import { MailService } from '../mail/mail.service';

@Injectable()
export class UserService {
  private static readonly OTP_TTL_MS = 10 * 60 * 1000;
  private static readonly OTP_MAX_ATTEMPTS = 5;

  constructor(
    @InjectModel(User.name)
    private readonly users: Model<User, {}, UserMethods>,
    @InjectModel(PasswordReset.name)
    private readonly resets: Model<PasswordResetDocument>,
    @InjectModel(EmailVerification.name)
    private readonly verifications: EmailVerificationModel,
    private readonly mail: MailService,
    private readonly jwt: JwtService,
  ) {}

  private signTokens(user: Pick<UserDocument, '_id' | 'email'>) {
    const payload = { sub: user._id.toHexString(), email: user.email };
    return {
      access_token: this.jwt.sign(payload, {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: process.env.JWT_ACCESS_TTL || '15m',
      }),
      refresh_token: this.jwt.sign(payload, {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: process.env.JWT_REFRESH_TTL || '7d',
      }),
    };
  }

  private generateOtp() {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  private hashOtp(otp: string) {
    return createHash('sha256').update(otp).digest('hex');
  }

  private async issueOtp(user: UserDocument) {
    const otp = this.generateOtp();
    const hash = this.hashOtp(otp);
    const expiresAt = new Date(Date.now() + UserService.OTP_TTL_MS);

    await this.verifications.findOneAndUpdate(
      { user: user._id },
      { otp_hash: hash, expires_at: expiresAt, attempts: 0, user: user._id },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    await this.mail.sendRegistrationOtp(user.email, otp, user.name);
  }

  async register(name: string, email: string, password: string) {
    const existing = await this.users.findOne({ email }).select('+password_hash');

    if (existing && existing.email_verified) {
      throw new BadRequestException('Email already in use');
    }

    const user = existing ?? new this.users({ name, email });
    user.name = name;
    user.email_verified = false;
    user.email_verified_at = undefined;
    await user.setPassword(password);
    await user.save();

    await this.issueOtp(user);

    return { message: 'Verification code sent to your email address.' };
  }

  async login(email: string, password: string) {
    // Include password_hash explicitly (it's select:false)
    const user = await this.users.findOne({ email }).select('+password_hash');
    if (!user) throw new UnauthorizedException('Invalid credentials');

    if (!user.email_verified) {
      throw new UnauthorizedException('Please verify your email before logging in.');
    }

    const ok = await user.comparePassword(password);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    const tokens = this.signTokens(user);
    return { user: { id: user._id, name: user.name, email: user.email }, ...tokens };
  }

  async refresh(token: string) {
    const payload = this.jwt.verify(token, { secret: process.env.JWT_REFRESH_SECRET });
    const user = await this.users.findById(payload.sub);
    if (!user) throw new UnauthorizedException();
    if (!user.email_verified) throw new UnauthorizedException('Email verification required.');
    return this.signTokens(user);
  }

  async verifyRegistrationOtp(email: string, otp: string) {
    const user = await this.users.findOne({ email });
    if (!user) throw new BadRequestException('Invalid verification request.');

    if (user.email_verified) {
      const tokens = this.signTokens(user);
      return {
        message: 'Email already verified.',
        user: { id: user._id, name: user.name, email: user.email },
        ...tokens,
      };
    }

    const verification = await this.verifications.findOne({ user: user._id });
    if (!verification || verification.expires_at.getTime() < Date.now()) {
      if (verification) await this.verifications.deleteOne({ _id: verification._id });
      throw new BadRequestException('Verification code expired. Request a new one.');
    }

    const incomingHash = this.hashOtp(otp);
    if (incomingHash !== verification.otp_hash) {
      const attempts = verification.attempts + 1;
      if (attempts >= UserService.OTP_MAX_ATTEMPTS) {
        await this.verifications.deleteOne({ _id: verification._id });
      } else {
        await this.verifications.updateOne({ _id: verification._id }, { attempts });
      }
      throw new BadRequestException('Invalid verification code.');
    }

    user.email_verified = true;
    user.email_verified_at = new Date();
    await user.save();

    await this.verifications.deleteOne({ _id: verification._id });

    const tokens = this.signTokens(user);
    return {
      message: 'Email verified successfully.',
      user: { id: user._id, name: user.name, email: user.email },
      ...tokens,
    };
  }

  async resendRegistrationOtp(email: string) {
    const user = await this.users.findOne({ email });
    if (!user || user.email_verified) return;

    await this.issueOtp(user);
  }

  async requestPasswordReset(email: string) {
    const user = await this.users.findOne({ email }).select('_id').lean(); // lean OK for id only
    if (!user) return;

    const token = randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 30 * 60 * 1000);

    await this.resets.create({
      user: new Types.ObjectId(user._id),
      token,
      expires_at: expires,
    });
  }

  async resetPassword(token: string, newPassword: string) {
    const pr = await this.resets.findOne({ token });
    if (!pr || pr.expires_at < new Date()) throw new BadRequestException('Invalid or expired token');

    const user = await this.users.findById(pr.user).select('+password_hash');
    if (!user) throw new BadRequestException('Invalid or expired token');

    await user.setPassword(newPassword);
    await user.save();

    await this.resets.deleteMany({ user: pr.user });  // consume + invalidate others
    return { message: 'Password updated' };
  }
}
