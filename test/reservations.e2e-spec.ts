import request from 'supertest';
import { Clock } from '../src/common/clock';
import { Reservation, ReservationStatus } from '../src/reservations/reservation.entity';
import { UserRole } from '../src/users/user.entity';
import { createActor, createRoom } from './support/fixtures';
import { useTestApp } from './support/test-app';
import { atLocal } from './support/time';

const bearer = { type: 'bearer' } as const;

describe('Listing and cancelling reservations', () => {
  const context = useTestApp();
  const api = () => request(context.app.getHttpServer());
  const repository = () => context.database.getRepository(Reservation);

  function reserve(
    userId: number,
    roomId: number,
    start = '07:00',
    end = '08:00',
    status = ReservationStatus.Active,
  ) {
    return repository().save({
      userId,
      roomId,
      startAt: new Date(atLocal(start)),
      endAt: new Date(atLocal(end)),
      status,
    });
  }

  function cancel(token: string, reservationId: number) {
    return api().patch(`/reservations/${reservationId}/cancel`).auth(token, bearer);
  }

  it('lists only the member’s own reservations, including cancelled ones', async () => {
    const member = await createActor(context, UserRole.User, 'member@example.com');
    const other = await createActor(context, UserRole.User, 'other@example.com');
    const room = await createRoom(context.database);
    const own = await reserve(member.id, room.id, '07:00', '08:00', ReservationStatus.Cancelled);
    await reserve(other.id, room.id);

    const result = await api().get('/reservations').auth(member.token, bearer).expect(200);
    expect(result.body).toMatchObject({
      items: [{ id: own.id, userId: member.id, status: 'cancelled' }],
      page: 1,
      limit: 20,
      total: 1,
    });
    await api()
      .get('/reservations')
      .query({ userId: other.id })
      .auth(member.token, bearer)
      .expect(403);
  });

  it('allows an administrator to paginate and filter by room, user, and overlapping dates', async () => {
    const admin = await createActor(context, UserRole.Admin);
    const first = await createActor(context, UserRole.User, 'first@example.com');
    const second = await createActor(context, UserRole.User, 'second@example.com');
    const room = await createRoom(context.database);
    const otherRoom = await createRoom(context.database);
    const matching = await reserve(first.id, room.id);
    const otherUser = await reserve(second.id, room.id, '08:00', '09:00');
    await reserve(first.id, otherRoom.id, '08:00', '09:00');
    await reserve(first.id, room.id, '09:00', '10:00', ReservationStatus.Cancelled);

    const page = await api().get('/reservations?page=2&limit=1').auth(admin.token, bearer).expect(200);
    expect(page.body).toMatchObject({
      items: [{ id: otherUser.id }],
      page: 2,
      limit: 1,
      total: 4,
    });
    const filtered = await api()
      .get('/reservations')
      .query({ roomId: room.id, userId: first.id, from: atLocal('07:30'), to: atLocal('09:00') })
      .auth(admin.token, bearer)
      .expect(200);
    expect(filtered.body).toMatchObject({ items: [{ id: matching.id }], total: 1 });
  });

  it.each([
    { roomId: 0 },
    { limit: 101 },
    { from: atLocal('07:00') },
    { from: atLocal('08:00'), to: atLocal('07:00') },
    { from: atLocal('07:00'), to: 'not-a-date' },
  ])('rejects invalid reservation filters', async (query) => {
    const admin = await createActor(context, UserRole.Admin);
    await api().get('/reservations').query(query).auth(admin.token, bearer).expect(400);
  });

  it('R6 accepts exactly one hour of notice and preserves the cancelled record', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const reservation = await reserve(member.id, room.id);

    await cancel(member.token, reservation.id).expect(204);
    await expect(repository().findOneBy({ id: reservation.id }))
      .resolves.toMatchObject({ status: ReservationStatus.Cancelled });
    const repeated = await cancel(member.token, reservation.id).expect(409);
    expect(repeated.body.code).toBe('RESERVATION_ALREADY_CANCELLED');
  });

  it('R6 rejects cancellation one millisecond after the one-hour deadline', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const reservation = await reserve(member.id, room.id);
    const clock = jest.spyOn(context.app.get(Clock), 'now')
      .mockReturnValue(new Date(atLocal('06:00:00.001')));
    try {
      const response = await cancel(member.token, reservation.id).expect(422);
      expect(response.body.code).toBe('CANCELLATION_TOO_LATE');
      await expect(repository().findOneBy({ id: reservation.id }))
        .resolves.toMatchObject({ status: ReservationStatus.Active });
    } finally {
      clock.mockRestore();
    }
  });

  it('allows an administrator to cancel another member’s reservation', async () => {
    const admin = await createActor(context, UserRole.Admin);
    const owner = await createActor(context, UserRole.User, 'owner@example.com');
    const other = await createActor(context, UserRole.User, 'other@example.com');
    const room = await createRoom(context.database);
    const reservation = await reserve(owner.id, room.id);

    await cancel(other.token, reservation.id).expect(403);
    await cancel(admin.token, reservation.id).expect(204);
    await cancel(admin.token, 999).expect(404);
  });
});
