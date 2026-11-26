import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export enum ReservationStatus {
  Active = 'active',
  Cancelled = 'cancelled',
}

@Entity('reservations')
export class Reservation {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ name: 'room_id', type: 'integer' })
  roomId!: number;

  @Column({ name: 'user_id', type: 'integer' })
  userId!: number;

  @Column({ name: 'start_at', type: 'timestamptz', precision: 3 })
  startAt!: Date;

  @Column({ name: 'end_at', type: 'timestamptz', precision: 3 })
  endAt!: Date;

  @Column({ type: 'varchar', length: 9, default: ReservationStatus.Active })
  status!: ReservationStatus;
}
