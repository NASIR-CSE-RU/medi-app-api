import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class AddFamilyMemberDto {
  @IsString()
  @MaxLength(120)
  name: string;

  @IsEmail()
  @MaxLength(191)
  email: string;

  @IsOptional()
  @IsString()
  image?: string | null;
}
