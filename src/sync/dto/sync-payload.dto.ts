import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class MedicineDto {
  @IsString()
  medId: string;

  @IsString()
  userId_fk: string;

  @IsString()
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsString()
  start_date?: string | null;

  @IsString()
  duration_days: string;

  @IsOptional()
  @IsString()
  duration_days_type?: string | null;

  @IsOptional()
  @IsInt()
  is_everyday?: number | null;

  @IsOptional()
  @IsString()
  days_of_week?: string | null;

  @IsOptional()
  @IsString()
  taken_way?: string | null;

  @IsOptional()
  @IsString()
  note?: string | null;

  @IsOptional()
  @IsInt()
  color?: number | null;

  @IsOptional()
  @IsBoolean()
  isAlarm?: boolean | null;
}

export class DoctorDto {
  @IsString()
  docId: string;

  @IsString()
  userId_fk: string;

  @IsString()
  @MaxLength(255)
  name: string;

  @IsString()
  @MaxLength(255)
  speciality: string;

  @IsOptional()
  @IsString()
  hospitalName?: string | null;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsOptional()
  @IsString()
  nextAppointment?: string | null;
}

export class MedicineTimeDto {
  @IsString()
  id: string;

  @IsString()
  timeId: string;

  @IsString()
  medicineId_fk: string;

  @IsString()
  time: string;

  @IsOptional()
  @IsString()
  dose?: string | null;

  @IsOptional()
  @IsInt()
  isNew?: number | null;
}

export class MedicineTakenDto {
  @IsString()
  takenId: string;

  @IsString()
  medicineId_fk: string;

  @IsString()
  timeId_fk: string;

  @IsString()
  date: string;

  @IsInt()
  is_taken: number;

  @IsOptional()
  @IsString()
  taken_at?: string | null;
}

export class UserFamilyDto {
  @IsString()
  ufId: string;

  @IsString()
  userId_fk: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  email?: string | null;

  @IsString()
  status: string;
}

export class SyncPayloadDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MedicineDto)
  medicines?: MedicineDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DoctorDto)
  doctors?: DoctorDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MedicineTimeDto)
  medicine_times?: MedicineTimeDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MedicineTakenDto)
  medicine_taken?: MedicineTakenDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserFamilyDto)
  user_family?: UserFamilyDto[];

  @IsOptional()
  @IsDateString()
  snapshot_date?: string;
}
