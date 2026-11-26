import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export enum RoomStatus {
  Active = 'active',
  Inactive = 'inactive',
}

@Entity('rooms')
export class Room {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'integer' })
  capacity!: number;

  @Column({ type: 'varchar', length: 120 })
  location!: string;

  @Column({ type: 'varchar', length: 8, default: RoomStatus.Active })
  status!: RoomStatus;
}
