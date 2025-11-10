import { IsEmail, IsMongoId, IsOptional } from 'class-validator';

export class SnapshotQueryDto {
  @IsOptional()
  @IsMongoId()
  user_id?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

