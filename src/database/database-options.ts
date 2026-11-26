import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { Reservation } from '../reservations/reservation.entity';
import { Room } from '../rooms/room.entity';
import { User } from '../users/user.entity';
import { CreateSchema1760000000000 } from './migrations/1760000000000-create-schema';

export function databaseOptions(): PostgresConnectionOptions {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is required.');
  }

  return {
    type: 'postgres',
    url,
    entities: [User, Room, Reservation],
    migrations: [CreateSchema1760000000000],
    synchronize: false,
  };
}
