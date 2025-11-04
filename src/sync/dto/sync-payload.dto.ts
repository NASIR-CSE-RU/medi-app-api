import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsInt, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';

export class DeviceUserDto {
  @IsInt()
  userId: number;

  @IsString()
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsString()
  image?: string | null;

  @IsOptional()
  @IsString()
  coverImage?: string | null;

  @IsString()
  @MaxLength(255)
  email: string;

  @IsOptional()
  @IsString()
  gender?: string | null;

  @IsOptional()
  @IsString()
  bloodGroup?: string | null;

  @IsOptional()
  @IsString()
  language?: string | null;

  @IsOptional()
  @IsString()
  birthday?: string | null;

  @IsInt()
  active: number;

  @IsInt()
  isPrimary: number;
}

export class MedicineDto {
  @IsInt()
  medId: number;

  @IsInt()
  userId_fk: number;

  @IsString()
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsString()
  image?: string | null;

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
}

export class DoctorDto {
  @IsInt()
  docId: number;

  @IsInt()
  userId_fk: number;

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

  @IsInt()
  timeId: number;

  @IsInt()
  medicineId_fk: number;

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
  @IsInt()
  takenId: number;

  @IsInt()
  medicineId_fk: number;

  @IsInt()
  timeId_fk: number;

  @IsString()
  date: string;

  @IsInt()
  is_taken: number;

  @IsOptional()
  @IsString()
  taken_at?: string | null;
}

export class UserFamilyDto {
  @IsInt()
  ufId: number;

  @IsInt()
  userId_fk: number;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  email?: string | null;

  @IsOptional()
  @IsString()
  image?: string | null;

  @IsString()
  status: string;
}

export class AndroidMetadataDto {
  @IsString()
  locale: string;
}

export class SyncPayloadDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeviceUserDto)
  users?: DeviceUserDto[];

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
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AndroidMetadataDto)
  android_metadata?: AndroidMetadataDto[];

  @IsOptional()
  @IsDateString()
  snapshot_date?: string;
}
