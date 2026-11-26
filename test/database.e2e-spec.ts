import { Reservation, ReservationStatus } from '../src/reservations/reservation.entity';
import { Room } from '../src/rooms/room.entity';
import { User } from '../src/users/user.entity';
import { createActor, createRoom } from './support/fixtures';
import { useTestApp } from './support/test-app';

describe('Database migrations', () => {
  const context = useTestApp();

  it('creates the tables mapped by the application', async () => {
    const dataSource = context.database;
    await expect(dataSource.getRepository(User).count()).resolves.toBe(0);
    await expect(dataSource.getRepository(Room).count()).resolves.toBe(0);
    await expect(dataSource.getRepository(Reservation).count()).resolves.toBe(0);
  });

  it('R1 rejects an overlapping active reservation in a direct database insert', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const reservations = context.database.getRepository(Reservation);
    const slot = {
      roomId: room.id,
      userId: member.id,
      startAt: new Date('2030-06-10T11:00:00.000Z'),
      endAt: new Date('2030-06-10T12:00:00.000Z'),
      status: ReservationStatus.Active,
    };

    await reservations.insert({ ...slot });
    await expect(reservations.insert({ ...slot })).rejects.toMatchObject({
      driverError: { code: '23P01', constraint: 'reservations_no_active_overlap' },
    });
  });
});
