import { IsNotEmpty, MinLength } from 'class-validator';
export class ResetDto {
  @IsNotEmpty() token: string;
  @MinLength(6) password: string;
}
