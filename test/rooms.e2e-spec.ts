import request from 'supertest';
import { RoomStatus } from '../src/rooms/room.entity';
import { UserRole } from '../src/users/user.entity';
import { createActor, createRoom } from './support/fixtures';
import { useTestApp } from './support/test-app';

const room = { name: '  Cedar  ', capacity: 8, location: ' First floor ' };

describe('Rooms', () => {
  const context = useTestApp();
  const api = () => request(context.app.getHttpServer());

  it('requires a valid bearer token', async () => {
    const missing = await api().get('/rooms').expect(401);
    const invalid = await api().get('/rooms').auth('invalid', { type: 'bearer' }).expect(401);
    expect(missing.body.code).toBe('TOKEN_REQUIRED');
    expect(invalid.body.code).toBe('INVALID_TOKEN');
  });

  it('allows an administrator to create, edit, and deactivate a room', async () => {
    const admin = await createActor(context, UserRole.Admin);
    const created = await api().post('/rooms').auth(admin.token, { type: 'bearer' }).send(room).expect(201);
    expect(created.body).toEqual({
      id: expect.any(Number),
      name: 'Cedar',
      capacity: 8,
      location: 'First floor',
      status: 'active',
    });

    const path = `/rooms/${created.body.id}`;
    const updated = await api().patch(path).auth(admin.token, { type: 'bearer' }).send({ capacity: 12 }).expect(200);
    expect(updated.body).toEqual({ ...created.body, capacity: 12 });
    await api().patch(`${path}/deactivate`).auth(admin.token, { type: 'bearer' }).expect(204);

    const list = await api().get('/rooms').auth(admin.token, { type: 'bearer' }).expect(200);
    expect(list.body.items).toEqual([{ ...updated.body, status: 'inactive' }]);
  });

  it('allows a member to list rooms and rejects room changes', async () => {
    const member = await createActor(context);
    const existing = await createRoom(context.database);
    const inactive = await createRoom(context.database, RoomStatus.Inactive);
    const list = await api().get('/rooms').auth(member.token, { type: 'bearer' }).expect(200);
    expect(list.body).toEqual({ items: [existing, inactive], page: 1, limit: 20, total: 2 });

    await api().post('/rooms').auth(member.token, { type: 'bearer' }).send(room).expect(403);
    await api().patch(`/rooms/${existing.id}`).auth(member.token, { type: 'bearer' }).send({ capacity: 10 }).expect(403);
    await api().patch(`/rooms/${existing.id}/deactivate`).auth(member.token, { type: 'bearer' }).expect(403);
  });

  it('paginates rooms in stable ID order', async () => {
    const member = await createActor(context);
    await createRoom(context.database);
    const second = await createRoom(context.database);
    const response = await api()
      .get('/rooms?page=2&limit=1')
      .auth(member.token, { type: 'bearer' })
      .expect(200);
    expect(response.body).toEqual({ items: [second], page: 2, limit: 1, total: 2 });
  });

  it.each([
    { ...room, capacity: 0 },
    { ...room, capacity: '8' },
    { ...room, name: '  ' },
    { ...room, status: 'inactive' },
  ])('rejects invalid room creation data', async (body) => {
    const admin = await createActor(context, UserRole.Admin);
    await api().post('/rooms').auth(admin.token, { type: 'bearer' }).send(body).expect(400);
  });

  it.each(['name', 'location'])('rejects a null character in %s on creation', async (field) => {
    const admin = await createActor(context, UserRole.Admin);
    const response = await api()
      .post('/rooms')
      .auth(admin.token, { type: 'bearer' })
      .send({ ...room, [field]: 'Room\u0000text' })
      .expect(400);
    expect(response.body).toEqual({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: expect.stringContaining(field + ' must not contain null characters'),
    });
  });

  it.each(['name', 'location'])('rejects a null character in %s on update', async (field) => {
    const admin = await createActor(context, UserRole.Admin);
    const existing = await createRoom(context.database);
    const response = await api()
      .patch('/rooms/' + existing.id)
      .auth(admin.token, { type: 'bearer' })
      .send({ [field]: 'Room\u0000text' })
      .expect(400);
    expect(response.body).toEqual({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: expect.stringContaining(field + ' must not contain null characters'),
    });
  });

  it('validates room IDs, update fields, and pagination', async () => {
    const admin = await createActor(context, UserRole.Admin);
    const existing = await createRoom(context.database);
    const path = `/rooms/${existing.id}`;
    await api().patch('/rooms/invalid').auth(admin.token, { type: 'bearer' }).send({ capacity: 1 }).expect(400);
    await api().patch(path).auth(admin.token, { type: 'bearer' }).send({ location: null }).expect(400);
    await api().patch(path).auth(admin.token, { type: 'bearer' }).send({}).expect(400);
    await api().get('/rooms?page=0&limit=101').auth(admin.token, { type: 'bearer' }).expect(400);
    await api().patch('/rooms/999/deactivate').auth(admin.token, { type: 'bearer' }).expect(404);
  });
});
