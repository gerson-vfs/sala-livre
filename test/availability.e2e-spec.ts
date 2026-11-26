import request from 'supertest';
import { RoomStatus } from '../src/rooms/room.entity';
import { UserRole } from '../src/users/user.entity';
import { createActor, createRoom } from './support/fixtures';
import { TEST_DAY, useTestApp } from './support/test-app';
import { atLocal } from './support/time';

const bearer = { type: 'bearer' } as const;

function interval(start: string, end: string) {
  return {
    startAt: new Date(atLocal(start)).toISOString(),
    endAt: new Date(atLocal(end)).toISOString(),
  };
}

describe('Room availability', () => {
  const context = useTestApp();
  const api = () => request(context.app.getHttpServer());

  function availability(token: string, roomId: number, date = TEST_DAY) {
    return api().get(`/rooms/${roomId}/availability`).query({ date }).auth(token, bearer);
  }

  function book(token: string, roomId: number, start: string, end: string) {
    return api()
      .post('/reservations')
      .auth(token, bearer)
      .send({ roomId, startAt: atLocal(start), endAt: atLocal(end) });
  }

  it('returns the entire daily window when the room has no active reservations', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const result = await availability(member.token, room.id).expect(200);
    expect(result.body).toEqual({ roomId: room.id, date: TEST_DAY, intervals: [interval('07:00', '20:00')] });
  });

  it('subtracts only the selected room’s reservations and skips zero-length gaps', async () => {
    const member = await createActor(context);
    const other = await createActor(context, UserRole.User, 'other@example.com');
    const admin = await createActor(context, UserRole.Admin);
    const room = await createRoom(context.database);
    const otherRoom = await createRoom(context.database);
    await book(member.token, room.id, '08:00', '09:00').expect(201);
    await book(member.token, room.id, '09:00', '10:00').expect(201);
    await book(member.token, room.id, '12:00', '13:00').expect(201);
    await book(other.token, otherRoom.id, '07:00', '08:00').expect(201);

    const result = await availability(admin.token, room.id).expect(200);
    expect(result.body.intervals).toEqual([
      interval('07:00', '08:00'),
      interval('10:00', '12:00'),
      interval('13:00', '20:00'),
    ]);
  });

  it('returns the time to availability after cancellation', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    const booking = await book(member.token, room.id, '07:00', '08:00').expect(201);
    const before = await availability(member.token, room.id).expect(200);
    expect(before.body.intervals).toEqual([interval('08:00', '20:00')]);

    await api().patch(`/reservations/${booking.body.id}/cancel`).auth(member.token, bearer).expect(204);
    const after = await availability(member.token, room.id).expect(200);
    expect(after.body.intervals).toEqual([interval('07:00', '20:00')]);
  });

  it('returns no intervals for an inactive room', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database, RoomStatus.Inactive);
    const result = await availability(member.token, room.id).expect(200);
    expect(result.body).toEqual({ roomId: room.id, date: TEST_DAY, intervals: [] });
  });

  it('validates the room and calendar day', async () => {
    const member = await createActor(context);
    const room = await createRoom(context.database);
    await availability(member.token, 999).expect(404);
    await availability(member.token, room.id, '2030-02-30').expect(400);
    await availability(member.token, room.id, '2030-06-10T00:00:00Z').expect(400);
    await api().get(`/rooms/${room.id}/availability`).auth(member.token, bearer).expect(400);
  });
});
