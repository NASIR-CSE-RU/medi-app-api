import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { User } from './entities/user.entity';
import { PasswordReset } from './entities/password-reset.entity';
import { randomBytes } from 'crypto';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(PasswordReset) private resets: Repository<PasswordReset>,
    private jwt: JwtService,
  ) {}

  private signTokens(user: User) {
    const payload = { sub: user.id, email: user.email };
    const access_token = this.jwt.sign(payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: process.env.JWT_ACCESS_TTL || '15m',
    });
    const refresh_token = this.jwt.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: process.env.JWT_REFRESH_TTL || '7d',
    });
    return { access_token, refresh_token };
  }

  async register(name: string, email: string, password: string) {
    const exists = await this.users.findOne({ where: { email } });
    if (exists) throw new BadRequestException('Email already in use');
    const user = this.users.create({ name, email });
    await user.setPassword(password);
    await this.users.save(user);
    const { access_token, refresh_token } = this.signTokens(user);
    return { user: { id: user.id, name: user.name, email: user.email }, access_token, refresh_token };
  }

  async login(email: string, password: string) {
    const user = await this.users.createQueryBuilder('u')
      .addSelect('u.password_hash')
      .where('u.email = :email', { email })
      .getOne();
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const ok = await user.comparePassword(password);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    const tokens = this.signTokens(user);
    return { user: { id: user.id, name: user.name, email: user.email }, ...tokens };
  }

  async refresh(token: string) {
    try {
      const payload = this.jwt.verify(token, { secret: process.env.JWT_REFRESH_SECRET });
      const user = await this.users.findOne({ where: { id: payload.sub } });
      if (!user) throw new UnauthorizedException();
      return this.signTokens(user);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async requestPasswordReset(email: string) {
    const user = await this.users.findOne({ where: { email } });
    if (!user) return; // don't leak existence

    const token = randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 1000 * 60 * 30); // 30 minutes

    const pr = this.resets.create({ user, token, expires_at: expires });
    await this.resets.save(pr);

    // TODO: send email via your mailer service
    // const link = `${process.env.APP_URL}/reset-password?token=${token}`;
    // await mailer.send(user.email, 'Reset your password', `Click: ${link}`);

    return; // intentionally no details
  }

  async resetPassword(token: string, newPassword: string) {
    const pr = await this.resets.findOne({ where: { token }, relations: ['user'] });
    if (!pr || pr.isExpired) throw new BadRequestException('Invalid or expired token');

    await pr.user.setPassword(newPassword);
    await this.users.save(pr.user);
    await this.resets.delete({ id: pr.id });            // consume token
    await this.resets.delete({ user: { id: pr.user.id } }); // invalidate other tokens (optional)

    return { message: 'Password updated' };
  }
}
