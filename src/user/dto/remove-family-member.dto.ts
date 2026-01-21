import { IsEmail } from 'class-validator';

export class RemoveFamilyMemberDto {
  @IsEmail()
  email: string;
}
