import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { UserService } from './user.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ForgotDto } from './dto/forgot.dto';
import { ResetDto } from './dto/reset.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { FindUserByEmailDto } from './dto/find-user-by-email.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AddFamilyMemberDto } from './dto/add-family-member.dto';
import { VerifyFamilyMemberDto } from './dto/verify-family-member.dto';
import { RequestResetOtpDto } from './dto/request-reset-otp.dto';
import { ConfirmResetOtpDto } from './dto/confirm-reset-otp.dto';
import { RemoveFamilyMemberDto } from './dto/remove-family-member.dto';

interface AuthenticatedRequest extends Request {
  user?: { sub?: string };
}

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

  @HttpCode(200)
  @Post('password-reset/otp/request')
  async requestOtp(@Body() dto: RequestResetOtpDto) {
    await this.service.requestPasswordResetOtp(dto.email);
    return {
      message: 'If the email exists, a verification code has been sent.',
    };
  }

  @HttpCode(200)
  @Post('password-reset/otp/confirm')
  async confirmOtp(@Body() dto: ConfirmResetOtpDto) {
    return this.service.resetPasswordWithOtp(dto.email, dto.otp, dto.password);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  async updateProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    const userId = req.user?.sub;
    return this.service.updateProfile(userId ?? '', dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  async getProfile(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.sub;
    return this.service.getProfile(userId ?? '');
  }

  @UseGuards(JwtAuthGuard)
  @Post('family-member')
  async addFamilyMember(
    @Req() req: AuthenticatedRequest,
    @Body() dto: AddFamilyMemberDto,
  ) {
    const userId = req.user?.sub;
    return this.service.addFamilyMember(userId ?? '', dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('family-member/verify')
  async verifyFamilyMember(
    @Req() req: AuthenticatedRequest,
    @Body() dto: VerifyFamilyMemberDto,
  ) {
    const userId = req.user?.sub;
    return this.service.verifyFamilyMember(userId ?? '', dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('family-members')
  async getFamilyMembers(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.sub;
    return this.service.getFamilyMembers(userId ?? '');
  }

  @UseGuards(JwtAuthGuard)
  @Delete('family-member')
  async removeFamilyMember(
    @Req() req: AuthenticatedRequest,
    @Query() query: RemoveFamilyMemberDto,
  ) {
    const userId = req.user?.sub;
    return this.service.removeFamilyMember(userId ?? '', query.email);
  }

  @UseGuards(JwtAuthGuard)
  @Get('family-member')
  async getProfileByEmail(@Query() query: FindUserByEmailDto) {
    return this.service.getProfileByEmail(query.email);
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async deleteAccount(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.sub;
    return this.service.deleteAccount(userId ?? '');
  }
}
