import { BeforeInsert, Column, CreateDateColumn, Entity, Index, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { PasswordReset } from './password-reset.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 120 })
  name: string;

  @Index({ unique: true })
  @Column({ length: 191 })
  email: string;

  @Column({ select: false })
  password_hash: string;

  @Column({ nullable: true, length: 12 })
  blood_group?: string;

  @Column({ nullable: true, length: 10 })
  gender?: string;

  @Column({ nullable: true, length: 8 })
  language?: string;

  @Column({ type: 'date', nullable: true })
  birthday?: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  @OneToMany(() => PasswordReset, pr => pr.user)
  resets: PasswordReset[];

  async setPassword(raw: string) {
    const salt = await bcrypt.genSalt(10);
    this.password_hash = await bcrypt.hash(raw, salt);
  }

  async comparePassword(raw: string) {
    return bcrypt.compare(raw, this.password_hash);
  }
}
