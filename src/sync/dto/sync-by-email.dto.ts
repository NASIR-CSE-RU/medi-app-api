import { IsEmail } from 'class-validator';
import { SyncPayloadDto } from './sync-payload.dto';

export class SyncByEmailDto extends SyncPayloadDto {
  @IsEmail()
  email: string;
}

export class SyncEmailQueryDto {
  @IsEmail()
  email: string;
}
