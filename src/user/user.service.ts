// user/user.service.ts
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model, Types } from 'mongoose';
import { createHash, randomBytes, randomInt } from 'crypto';

import { User } from './schemas/user.schema';
import type { UserDocument, UserMethods } from './schemas/user.schema';
import {
  PasswordReset,
  PasswordResetDocument,
} from './schemas/password-reset.schema';
import {
  PasswordResetOtp,
  PasswordResetOtpDocument,
} from './schemas/password-reset-otp.schema';
import { EmailVerification } from './schemas/email-verification.schema';
import type { EmailVerificationModel } from './schemas/email-verification.schema';
import { MailService } from '../mail/mail.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { AddFamilyMemberDto } from './dto/add-family-member.dto';
import { VerifyFamilyMemberDto } from './dto/verify-family-member.dto';
import {
  FamilyMember,
  FamilyMemberDocument,
} from './schemas/family-member.schema';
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
} from '../sync/schemas/sync-snapshot.schema';

@Injectable()
export class UserService {
  private static readonly OTP_TTL_MS = 10 * 60 * 1000;
  private static readonly OTP_MAX_ATTEMPTS = 5;

  constructor(
    @InjectModel(User.name)
    private readonly users: Model<User, {}, UserMethods>,
    @InjectModel(PasswordReset.name)
    private readonly resets: Model<PasswordResetDocument>,
    @InjectModel(PasswordResetOtp.name)
    private readonly resetOtps: Model<PasswordResetOtpDocument>,
    @InjectModel(EmailVerification.name)
    private readonly verifications: EmailVerificationModel,
    @InjectModel(FamilyMember.name)
    private readonly familyMembers: Model<FamilyMemberDocument>,
    @InjectModel(UserMedicine.name)
    private readonly userMedicines: Model<UserMedicineDocument>,
    @InjectModel(UserDoctor.name)
    private readonly userDoctors: Model<UserDoctorDocument>,
    @InjectModel(UserMedicineTime.name)
    private readonly userMedicineTimes: Model<UserMedicineTimeDocument>,
    @InjectModel(UserMedicineTaken.name)
    private readonly userMedicineTaken: Model<UserMedicineTakenDocument>,
    @InjectModel(DocumentSnapshot.name)
    private readonly documentSnapshots: Model<DocumentSnapshotDocument>,
    private readonly mail: MailService,
    private readonly jwt: JwtService,
  ) {}

  private signTokens(user: Pick<UserDocument, '_id' | 'email'>) {
    const payload = { sub: user._id.toHexString(), email: user.email };
    return {
      access_token: this.jwt.sign(payload, {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: process.env.JWT_ACCESS_TTL || '15d',
      }),
      refresh_token: this.jwt.sign(payload, {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: process.env.JWT_REFRESH_TTL || '30d',
      }),
    };
  }

  private generateOtp() {
    if (this.isDevelopment()) return '1234';
    return randomInt(0, 10_000).toString().padStart(4, '0');
  }

  private hashOtp(otp: string) {
    return createHash('sha256').update(otp).digest('hex');
  }

  private coerceFlag(flag?: number | boolean | null) {
    if (flag === null || flag === undefined) return undefined;
    if (typeof flag === 'boolean') return flag;
    return flag === 1;
  }

  private buildProfileResponse(user: UserDocument) {
    return {
      id: user._id,
      name: user.name,
      email: user.email,
      gender: user.gender ?? null,
      bloodGroup: user.bloodGroup ?? null,
      language: user.language ?? null,
      birthday: user.birthday ?? null,
      active: !!user.active,
      isPrimary: !!user.isPrimary,
      email_verified: user.email_verified,
    };
  }

  private buildFamilyMemberResponse(member: FamilyMemberDocument) {
    const inviteeId =
      member.invitee instanceof Types.ObjectId
        ? member.invitee.toHexString()
        : (member.invitee ?? null);
    return {
      familyMemberId: inviteeId ?? member._id,
      userId_fk:
        member.user instanceof Types.ObjectId
          ? member.user.toHexString()
          : member.user,
      name: member.name,
      email: member.email,
      status: member.status,
    };
  }

  private buildUserSummary(user?: UserDocument | null) {
    if (!user) return null;
    return {
      id: user._id,
      name: user.name,
      email: user.email,
    };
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

  private assignFamilyMemberOtp(member: FamilyMemberDocument) {
    const otp = this.generateOtp();
    member.otp_hash = this.hashOtp(otp);
    member.otp_expires_at = new Date(Date.now() + UserService.OTP_TTL_MS);
    member.otp_attempts = 0;
    return otp;
  }

  private async ensureUserExistsForFamilyMember(member: FamilyMemberDocument) {
    const existing = await this.users.findOne({ email: member.email });
    if (existing) {
      return { created: false, user: existing };
    }

    const user = new this.users({
      name: member.name,
      email: member.email,
      email_verified: true,
      email_verified_at: new Date(),
      active: true,
      isPrimary: false,
    });

    const tempPassword = randomBytes(16).toString('hex');
    await user.setPassword(tempPassword);
    await user.save();

    return { created: true, user };
  }

  private isDevelopment() {
    return process.env.NODE_ENV?.toLowerCase() === 'development';
  }

  async register(name: string, email: string, password: string) {
    const existing = await this.users
      .findOne({ email })
      .select('+password_hash');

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
      throw new UnauthorizedException(
        'Please verify your email before logging in.',
      );
    }

    const ok = await user.comparePassword(password);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    const tokens = this.signTokens(user);
    return {
      user: { id: user._id, name: user.name, email: user.email },
      ...tokens,
    };
  }

  async refresh(token: string) {
    const payload = this.jwt.verify(token, {
      secret: process.env.JWT_REFRESH_SECRET,
    });
    const user = await this.users.findById(payload.sub);
    if (!user) throw new UnauthorizedException();
    if (!user.email_verified)
      throw new UnauthorizedException('Email verification required.');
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
      if (verification)
        await this.verifications.deleteOne({ _id: verification._id });
      throw new BadRequestException(
        'Verification code expired. Request a new one.',
      );
    }

    const incomingHash = this.hashOtp(otp);
    if (incomingHash !== verification.otp_hash) {
      const attempts = verification.attempts + 1;
      if (attempts >= UserService.OTP_MAX_ATTEMPTS) {
        await this.verifications.deleteOne({ _id: verification._id });
      } else {
        await this.verifications.updateOne(
          { _id: verification._id },
          { attempts },
        );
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
    if (!pr || pr.expires_at < new Date())
      throw new BadRequestException('Invalid or expired token');

    const user = await this.users.findById(pr.user).select('+password_hash');
    if (!user) throw new BadRequestException('Invalid or expired token');

    await user.setPassword(newPassword);
    await user.save();

    await this.resets.deleteMany({ user: pr.user }); // consume + invalidate others
    return { message: 'Password updated' };
  }

  async requestPasswordResetOtp(email: string) {
    const user = await this.users.findOne({ email });
    if (!user) return;

    const otp = this.generateOtp();
    const expiresAt = new Date(Date.now() + UserService.OTP_TTL_MS);
    await this.resetOtps.findOneAndUpdate(
      { user: user._id },
      {
        user: user._id,
        otp_hash: this.hashOtp(otp),
        expires_at: expiresAt,
        attempts: 0,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    if (!this.isDevelopment()) {
      await this.mail.sendPasswordResetOtp(user.email, otp, user.name);
    }
  }

  async resetPasswordWithOtp(email: string, otp: string, newPassword: string) {
    const user = await this.users.findOne({ email }).select('+password_hash');
    if (!user) throw new BadRequestException('Invalid or expired code.');

    const request = await this.resetOtps.findOne({ user: user._id });
    if (!request || request.expires_at.getTime() < Date.now()) {
      if (request) await this.resetOtps.deleteOne({ _id: request._id });
      throw new BadRequestException('Invalid or expired code.');
    }

    const incomingHash = this.hashOtp(otp);
    if (incomingHash !== request.otp_hash) {
      const attempts = request.attempts + 1;
      if (attempts >= UserService.OTP_MAX_ATTEMPTS) {
        await this.resetOtps.deleteOne({ _id: request._id });
      } else {
        await this.resetOtps.updateOne({ _id: request._id }, { attempts });
      }
      throw new BadRequestException('Invalid verification code.');
    }

    await user.setPassword(newPassword);
    await user.save();

    await Promise.all([
      this.resetOtps.deleteOne({ _id: request._id }),
      this.resets.deleteMany({ user: user._id }),
    ]);

    return { message: 'Password updated successfully.' };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new UnauthorizedException('Invalid user context');
    }

    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (dto.email && dto.email !== user.email) {
      const existing = await this.users.findOne({
        email: dto.email,
        _id: { $ne: user._id },
      });
      if (existing) {
        throw new BadRequestException('Email already in use');
      }
      user.email = dto.email;
      user.email_verified = false;
      user.email_verified_at = undefined;
    }

    if (dto.name !== undefined) user.name = dto.name;
    if (dto.gender !== undefined) user.gender = dto.gender;
    if (dto.bloodGroup !== undefined) user.bloodGroup = dto.bloodGroup;
    if (dto.language !== undefined) user.language = dto.language;
    if (dto.birthday !== undefined) user.birthday = dto.birthday;

    if (dto.active !== undefined) {
      if (dto.active === null) {
        user.active = undefined;
      } else {
        const activeFlag = this.coerceFlag(dto.active);
        if (activeFlag !== undefined) {
          user.active = activeFlag;
        }
      }
    }

    if (dto.isPrimary !== undefined) {
      if (dto.isPrimary === null) {
        user.isPrimary = undefined;
      } else {
        const primaryFlag = this.coerceFlag(dto.isPrimary);
        if (primaryFlag !== undefined) {
          user.isPrimary = primaryFlag;
        }
      }
    }

    await user.save();

    return {
      message: 'Profile updated successfully.',
      user: this.buildProfileResponse(user),
    };
  }

  async getProfile(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new UnauthorizedException('Invalid user context');
    }

    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return { user: this.buildProfileResponse(user) };
  }

  async getProfileByEmail(email: string) {
    const user = await this.users.findOne({ email });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return { user: this.buildProfileResponse(user) };
  }

  async addFamilyMember(userId: string, dto: AddFamilyMemberDto) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new UnauthorizedException('Invalid user context');
    }

    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedUserEmail = user.email?.trim().toLowerCase();

    if (normalizedEmail === normalizedUserEmail) {
      throw new BadRequestException('You cannot add yourself as a family member.');
    }

    const existing = await this.familyMembers
      .findOne({ user: user._id, email: normalizedEmail })
      .select('+otp_hash +otp_attempts +otp_expires_at');

    if (existing) {
      const ensureResult = await this.ensureUserExistsForFamilyMember(existing);
      existing.invitee = ensureResult.user?._id ?? null;

      if (existing.status === 'verified') {
        await existing.save();
        const familyMember = this.buildFamilyMemberResponse(existing);
        return {
          message: 'Family member already verified.',
          familyMemberId: familyMember.familyMemberId,
          familyMember,
          linkedUser: this.buildUserSummary(ensureResult.user),
          linkedUserCreated: ensureResult.created,
        };
      }

      const otp = this.assignFamilyMemberOtp(existing);
      await existing.save();
      await this.mail.sendFamilyMemberOtp(
        existing.email,
        otp,
        user.name,
        existing.name,
      );

      const familyMember = this.buildFamilyMemberResponse(existing);
      return {
        message:
          'Pending family member found. A new verification code has been sent.',
        familyMemberId: familyMember.familyMemberId,
        familyMember,
        linkedUser: this.buildUserSummary(ensureResult.user),
        linkedUserCreated: ensureResult.created,
      };
    }

    const member = new this.familyMembers({
      user: user._id,
      name: dto.name.trim(),
      email: normalizedEmail,
      status: 'pending',
    });

    const ensureResult = await this.ensureUserExistsForFamilyMember(member);
    member.invitee = ensureResult.user?._id ?? null;

    const otp = this.assignFamilyMemberOtp(member);
    await member.save();

    await this.mail.sendFamilyMemberOtp(
      member.email,
      otp,
      user.name,
      member.name,
    );

    const familyMember = this.buildFamilyMemberResponse(member);
    return {
      message: 'Family member added. Verification code sent.',
      familyMemberId: familyMember.familyMemberId,
      familyMember,
      linkedUser: this.buildUserSummary(ensureResult.user),
      linkedUserCreated: ensureResult.created,
    };
  }

  async verifyFamilyMember(userId: string, dto: VerifyFamilyMemberDto) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new UnauthorizedException('Invalid user context');
    }

    if (!Types.ObjectId.isValid(dto.familyMemberId)) {
      throw new BadRequestException('Invalid family member reference.');
    }

    const memberId = new Types.ObjectId(dto.familyMemberId);
    const userObjectId = new Types.ObjectId(userId);
    const member = await this.familyMembers
      .findOne({ invitee: memberId, user: userObjectId })
      .select('+otp_hash +otp_attempts +otp_expires_at');

    if (!member) {
      throw new NotFoundException('Family member not found');
    }

    if (member.status === 'verified') {
      const ensureResult = await this.ensureUserExistsForFamilyMember(member);
      member.invitee = ensureResult.user?._id ?? null;
      await member.save();
      const familyMember = this.buildFamilyMemberResponse(member);
      return {
        message: 'Family member already verified.',
        familyMemberId: familyMember.familyMemberId,
        familyMember,
        linkedUser: this.buildUserSummary(ensureResult.user),
        linkedUserCreated: ensureResult.created,
      };
    }

    if (
      !member.otp_hash ||
      !member.otp_expires_at ||
      member.otp_expires_at.getTime() < Date.now()
    ) {
      const otp = this.assignFamilyMemberOtp(member);
      await member.save();
      await this.mail.sendFamilyMemberOtp(member.email, otp);
      throw new BadRequestException(
        'Verification code expired. A new code has been sent.',
      );
    }

    const incomingHash = this.hashOtp(dto.otp);
    if (incomingHash !== member.otp_hash) {
      member.otp_attempts = (member.otp_attempts ?? 0) + 1;
      if (member.otp_attempts >= UserService.OTP_MAX_ATTEMPTS) {
        const otp = this.assignFamilyMemberOtp(member);
        await member.save();
        await this.mail.sendFamilyMemberOtp(member.email, otp);
        throw new BadRequestException(
          'Too many invalid attempts. A new code has been sent.',
        );
      }

      await member.save();
      throw new BadRequestException('Invalid verification code.');
    }

    member.status = 'verified';
    member.otp_hash = null;
    member.otp_expires_at = null;
    member.otp_attempts = 0;

    const { created, user } =
      await this.ensureUserExistsForFamilyMember(member);
    member.invitee = user?._id ?? null;
    await member.save();

    const familyMember = this.buildFamilyMemberResponse(member);

    return {
      message: 'Family member verified successfully.',
      familyMemberId: familyMember.familyMemberId,
      familyMember,
      linkedUser: this.buildUserSummary(user),
      linkedUserCreated: created,
    };
  }

  async getFamilyMembers(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new UnauthorizedException('Invalid user context');
    }
    const userObjectId = new Types.ObjectId(userId);
    const members = await this.familyMembers.find({
      user: userObjectId,
      status: 'verified',
    });
    if (!members.length) return [];

    const inviteeIds = members
      .map((member) => {
        if (!member.invitee) return null;
        if (member.invitee instanceof Types.ObjectId) {
          return member.invitee;
        }
        if (
          typeof member.invitee === 'string' &&
          Types.ObjectId.isValid(member.invitee)
        ) {
          return new Types.ObjectId(member.invitee);
        }
        return null;
      })
      .filter((id): id is Types.ObjectId => id !== null);

    const normalizedEmails = members
      .map((member) => member.email?.trim().toLowerCase())
      .filter((email): email is string => Boolean(email));

    const orConditions: Record<string, unknown>[] = [];
    if (inviteeIds.length) {
      orConditions.push({ _id: { $in: inviteeIds } });
    }
    if (normalizedEmails.length) {
      orConditions.push({ email: { $in: normalizedEmails } });
    }

    let existingUsers: Array<{ _id: Types.ObjectId; email: string }> = [];
    if (orConditions.length > 0) {
      existingUsers = (await this.users
        .find({ $or: orConditions })
        .select('_id email')
        .lean()) as Array<{ _id: Types.ObjectId; email: string }>;
    }

    const existingUserIds = new Set(
      existingUsers
        .map((user) =>
          user._id instanceof Types.ObjectId
            ? user._id.toHexString()
            : String(user._id),
        )
        .filter((id): id is string => Boolean(id)),
    );

    const existingUserEmails = new Set(
      existingUsers
        .map((user) =>
          typeof user.email === 'string' ? user.email.toLowerCase() : undefined,
        )
        .filter((email): email is string => Boolean(email)),
    );

    return members.map((member) => {
      const response = this.buildFamilyMemberResponse(member);
      const inviteeKey =
        member.invitee instanceof Types.ObjectId
          ? member.invitee.toHexString()
          : typeof member.invitee === 'string'
            ? member.invitee
            : null;
      const emailKey = member.email?.trim().toLowerCase();
      const hasLinkedUser =
        (inviteeKey && existingUserIds.has(inviteeKey)) ||
        (emailKey && existingUserEmails.has(emailKey));
      if (!hasLinkedUser) {
        return { ...response, status: 'inactive' as const };
      }
      return response;
    });
  }

  async removeFamilyMember(userId: string, email: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new UnauthorizedException('Invalid user context');
    }

    const userObjectId = new Types.ObjectId(userId);
    const normalizedEmail = email.trim().toLowerCase();

    const removed = await this.familyMembers.findOneAndDelete({
      user: userObjectId,
      email: normalizedEmail,
    });

    if (!removed) {
      throw new NotFoundException('Family member not found');
    }

    return { message: 'Family member removed successfully.' };
  }

  async deleteAccount(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new UnauthorizedException('Invalid user context');
    }

    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const userObjectId = user._id;

    await Promise.all([
      this.resets.deleteMany({ user: userObjectId }),
      this.resetOtps.deleteMany({ user: userObjectId }),
      this.verifications.deleteOne({ user: userObjectId }),
      this.familyMembers.deleteMany({ user: userObjectId }),
      this.userMedicines.deleteMany({ user: userObjectId }),
      this.userDoctors.deleteMany({ user: userObjectId }),
      this.userMedicineTimes.deleteMany({ user: userObjectId }),
      this.userMedicineTaken.deleteMany({ user: userObjectId }),
      this.documentSnapshots.deleteMany({ user: userObjectId }),
    ]);

    await user.deleteOne();

    return { message: 'Account deleted successfully.' };
  }
}
