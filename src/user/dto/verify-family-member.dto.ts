import { IsMongoId, IsNotEmpty, Length } from 'class-validator';

export class VerifyFamilyMemberDto {
  @IsMongoId()
  familyMemberId: string;

  @IsNotEmpty()
  @Length(6, 6)
  otp: string;
}
