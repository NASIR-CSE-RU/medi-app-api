import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from './user.entity';

@Entity('password_resets')
@Index(['token'], { unique: true })
export class PasswordReset {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User, u => u.resets, { onDelete: 'CASCADE' })
  user: User;

  @Column({ length: 128 })
  token: string;

  @Column({ type: 'datetime' })
  expires_at: Date;

  @CreateDateColumn()
  created_at: Date;

  get isExpired() {
    return new Date() > this.expires_at;
  }
}
