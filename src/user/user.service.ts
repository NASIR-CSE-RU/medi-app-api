// user/user.service.ts
import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'crypto';

import { User } from './schemas/user.schema';
import type { UserDocument, UserMethods } from './schemas/user.schema';
import { PasswordReset, PasswordResetDocument } from './schemas/password-reset.schema';

@Injectable()
export class UserService {
   constructor(
    @InjectModel(User.name)
    private readonly users: Model<User, {}, UserMethods>,
    @InjectModel(PasswordReset.name)
    private readonly resets: Model<PasswordResetDocument>,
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

  async register(name: string, email: string, password: string) {
    const exists = await this.users.exists({ email });
    if (exists) throw new BadRequestException('Email already in use');

    // Create a real document (has methods). Avoid `.lean()` here.
    const user = new this.users({ name, email });
    await user.setPassword(password);
    await user.save();

    const tokens = this.signTokens(user);
    return { user: { id: user._id, name: user.name, email: user.email }, ...tokens };
  }

  async login(email: string, password: string) {
    // Include password_hash explicitly (it's select:false)
    const user = await this.users.findOne({ email }).select('+password_hash');
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const ok = await user.comparePassword(password);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    const tokens = this.signTokens(user);
    return { user: { id: user._id, name: user.name, email: user.email }, ...tokens };
  }

  async refresh(token: string) {
    const payload = this.jwt.verify(token, { secret: process.env.JWT_REFRESH_SECRET });
    const user = await this.users.findById(payload.sub);
    if (!user) throw new UnauthorizedException();
    return this.signTokens(user);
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
