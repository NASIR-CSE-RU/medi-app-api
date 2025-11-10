import { IsEmail } from 'class-validator';

export class RequestResetOtpDto {
  @IsEmail()
  email: string;
}
