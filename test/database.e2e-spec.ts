import { Reservation } from '../src/reservations/reservation.entity';
import { Room } from '../src/rooms/room.entity';
import { User } from '../src/users/user.entity';
import { useTestApp } from './support/test-app';

describe('Database migrations', () => {
  const context = useTestApp();

  it('creates the tables mapped by the application', async () => {
    const dataSource = context.database;
    await expect(dataSource.getRepository(User).count()).resolves.toBe(0);
    await expect(dataSource.getRepository(Room).count()).resolves.toBe(0);
    await expect(dataSource.getRepository(Reservation).count()).resolves.toBe(0);
  });
});
