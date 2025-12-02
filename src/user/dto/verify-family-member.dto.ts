import { IsMongoId, IsNotEmpty, Length } from 'class-validator';

export class VerifyFamilyMemberDto {
  @IsMongoId()
  familyMemberId: string;

  @IsNotEmpty()
  @Length(4, 4)
  otp: string;
}
