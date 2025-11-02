import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { UserService } from './user.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ForgotDto } from './dto/forgot.dto';
import { ResetDto } from './dto/reset.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';

@Controller('user')
export class UserController {
  constructor(private readonly service: UserService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) {
    return this.service.register(dto.name, dto.email, dto.password);
  }

  @HttpCode(200)
  @Post('register/verify')
  async verify(@Body() dto: VerifyOtpDto) {
    return this.service.verifyRegistrationOtp(dto.email, dto.otp);
  }

  @HttpCode(200)
  @Post('register/resend')
  async resend(@Body() dto: ResendOtpDto) {
    await this.service.resendRegistrationOtp(dto.email);
    return { message: 'If the account exists, a new code has been emailed.' };
  }

  @HttpCode(200)
  @Post('login')
  async login(@Body() dto: LoginDto) {
    return this.service.login(dto.email, dto.password);
  }

  @HttpCode(200)
  @Post('refresh')
  async refresh(@Body('refresh_token') refresh_token: string) {
    return this.service.refresh(refresh_token);
  }

  @HttpCode(200)
  @Post('forgot-password')
  async forgot(@Body() dto: ForgotDto) {
    await this.service.requestPasswordReset(dto.email);
    return { message: 'If the email exists, a reset link has been sent.' };
  }

  @HttpCode(200)
  @Post('reset-password')
  async reset(@Body() dto: ResetDto) {
    return this.service.resetPassword(dto.token, dto.password);
  }
}
