import request from 'supertest';
import { Reservation, ReservationStatus } from '../src/reservations/reservation.entity';
import { Room, RoomStatus } from '../src/rooms/room.entity';
import { UserRole } from '../src/users/user.entity';
import { createActor, createRoom } from './support/fixtures';
import { useTestApp } from './support/test-app';
import { atLocal } from './support/time';

describe('Creating reservations', () => {
  const context = useTestApp();
  const api = () => request(context.app.getHttpServer());
  const repository = () => context.database.getRepository(Reservation);

  function book(token: string, roomId: number, startAt = atLocal('08:00'), endAt = atLocal('09:00')) {
    return api().post('/reservations').auth(token, { type: 'bearer' }).send({ roomId, startAt, endAt });
  }

  it('creates a reservation for the authenticated member and returns instants in UTC', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const response = await book(member.token, room.id).expect(201);
    expect(response.body).toEqual({
      id: expect.any(Number),
      roomId: room.id,
      userId: member.id,
      startAt: '2030-06-10T11:00:00.000Z',
      endAt: '2030-06-10T12:00:00.000Z',
      status: 'active',
    });
  });

  it('requires the member role and an existing room', async () => {
    const admin = await createActor(context, UserRole.Admin);
    const room = await createRoom(context.database);
    await book(admin.token, room.id).expect(403);

    const member = await createActor(context);
    const response = await book(member.token, 999).expect(404);
    expect(response.body.code).toBe('ROOM_NOT_FOUND');
  });

  it.each([
    ['2030-06-10T08:00:00', atLocal('09:00')],
    ['2030-02-30T08:00:00-03:00', atLocal('09:00')],
    ['2030-06-10T08:00:00+99:99', atLocal('09:00')],
  ])('requires valid timestamps with explicit offsets', async (startAt, endAt) => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    await book(member.token, room.id, startAt, endAt).expect(400);
  });

  it('R1 accepts exactly one of two overlapping requests in the same room', async () => {
    const first = await createActor(context, UserRole.User, 'first@example.com');
    const second = await createActor(context, UserRole.User, 'second@example.com');
    const room = await createRoom(context.database);

    const results = await Promise.all([
      book(first.token, room.id, atLocal('08:00'), atLocal('09:00')),
      book(second.token, room.id, atLocal('08:30'), atLocal('09:30')),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(results.find(({ status }) => status === 409)?.body.code).toBe('RESERVATION_OVERLAP');
    await expect(repository().countBy({ roomId: room.id })).resolves.toBe(1);
  });

  it('R1 permits adjoining slots, cancelled slots, and simultaneous use of different rooms', async () => {
    const member = await createActor(context);
    const firstRoom = await createRoom(context.database);
    const secondRoom = await createRoom(context.database);
    await repository().insert({
      roomId: firstRoom.id,
      userId: member.id,
      startAt: new Date(atLocal('08:00')),
      endAt: new Date(atLocal('09:00')),
      status: ReservationStatus.Cancelled,
    });

    await book(member.token, firstRoom.id).expect(201);
    await book(member.token, firstRoom.id, atLocal('09:00'), atLocal('10:00')).expect(201);
    await book(member.token, secondRoom.id).expect(201);
  });

  it('R2 rejects a reservation in the past', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const response = await book(
      member.token,
      room.id,
      atLocal('08:00', '2030-06-09'),
      atLocal('09:00', '2030-06-09'),
    ).expect(422);
    expect(response.body.code).toBe('RESERVATION_IN_PAST');
  });

  it.each([
    ['08:00', '08:00'],
    ['08:00', '08:29:59.999'],
    ['08:00', '12:00:00.001'],
  ])('R3 rejects durations outside the inclusive 30-minute to four-hour range', async (start, end) => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const response = await book(member.token, room.id, atLocal(start), atLocal(end)).expect(422);
    expect(response.body.code).toBe('INVALID_RESERVATION_DURATION');
  });

  it('R3 and R4 allow both duration limits and both daily boundaries', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    await book(member.token, room.id, atLocal('07:00'), atLocal('07:30')).expect(201);
    await book(member.token, room.id, '2030-06-10T19:00:00Z', '2030-06-10T23:00:00Z').expect(201);
  });

  it.each([
    [atLocal('06:59:59.999'), atLocal('08:00')],
    [atLocal('19:00'), atLocal('20:00:00.001')],
    [atLocal('23:30'), atLocal('00:30', '2030-06-11')],
  ])('R4 rejects time outside the daily window or spanning local dates', async (startAt, endAt) => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const response = await book(member.token, room.id, startAt, endAt).expect(422);
    expect(response.body.code).toBe('OUTSIDE_BOOKING_HOURS');
  });

  it('R5 enforces the future limit across concurrent requests in different rooms', async () => {
    const member = await createActor(context);
    const firstRoom = await createRoom(context.database);
    const secondRoom = await createRoom(context.database);
    await book(member.token, firstRoom.id, atLocal('07:00'), atLocal('08:00')).expect(201);
    await book(member.token, firstRoom.id, atLocal('08:00'), atLocal('09:00')).expect(201);

    const results = await Promise.all([
      book(member.token, firstRoom.id, atLocal('09:00'), atLocal('10:00')),
      book(member.token, secondRoom.id, atLocal('09:00'), atLocal('10:00')),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(results.find(({ status }) => status === 409)?.body.code).toBe('FUTURE_RESERVATION_LIMIT');
    await expect(repository().countBy({ userId: member.id })).resolves.toBe(3);
  });

  it('R5 excludes reservations in the past and cancelled reservations from the limit', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const ids = { userId: member.id, roomId: room.id };
    await repository().insert([
      {
        ...ids,
        startAt: new Date(atLocal('08:00', '2030-06-09')),
        endAt: new Date(atLocal('09:00', '2030-06-09')),
        status: ReservationStatus.Active,
      },
      {
        ...ids,
        startAt: new Date(atLocal('10:00')),
        endAt: new Date(atLocal('11:00')),
        status: ReservationStatus.Cancelled,
      },
    ]);
    await book(member.token, room.id, atLocal('07:00'), atLocal('08:00')).expect(201);
    await book(member.token, room.id, atLocal('08:00'), atLocal('09:00')).expect(201);
    await book(member.token, room.id, atLocal('09:00'), atLocal('10:00')).expect(201);
    await book(member.token, room.id, atLocal('10:00'), atLocal('11:00')).expect(409);
  });

  it('R7 prevents booking an inactive room and preserves preexisting reservations', async () => {
    const admin = await createActor(context, UserRole.Admin);
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const existing = await book(member.token, room.id).expect(201);
    await api().patch(`/rooms/${room.id}/deactivate`).auth(admin.token, { type: 'bearer' }).expect(204);

    await expect(context.database.getRepository(Room).findOneBy({ id: room.id }))
      .resolves.toMatchObject({ status: RoomStatus.Inactive });
    const response = await book(member.token, room.id, atLocal('09:00'), atLocal('10:00')).expect(409);
    expect(response.body.code).toBe('ROOM_INACTIVE');
    await expect(repository().findOneBy({ id: existing.body.id }))
      .resolves.toMatchObject({ status: ReservationStatus.Active });
  });
});
