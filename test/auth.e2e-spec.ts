import request from 'supertest';
import { User } from '../src/users/user.entity';
import { useTestApp } from './support/test-app';

const credentials = { email: 'Member@example.com', password: 'a-strong-password' };

describe('Authentication', () => {
  const context = useTestApp();
  const api = () => request(context.app.getHttpServer());

  it('registers a user with a normalized email and a hashed password', async () => {
    const response = await api()
      .post('/auth/register')
      .send(credentials)
      .expect(201);
    expect(response.body).toEqual({
      id: expect.any(Number),
      email: 'member@example.com',
      role: 'user',
    });

    const stored = await context.database.getRepository(User).findOneOrFail({
      where: { id: response.body.id },
      select: { passwordHash: true },
    });
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$\d{2}\$/);
    expect(stored.passwordHash).not.toBe(credentials.password);
  });

  it('issues a one-hour JWT for valid credentials', async () => {
    const registered = await api().post('/auth/register').send(credentials).expect(201);
    const response = await api().post('/auth/login').send(credentials).expect(200);
    const payload = JSON.parse(
      Buffer.from(response.body.accessToken.split('.')[1], 'base64url').toString(),
    );
    expect(payload).toMatchObject({ sub: registered.body.id, role: 'user' });
    expect(payload.exp - payload.iat).toBe(3600);
  });

  it('rejects duplicate emails regardless of case', async () => {
    await api().post('/auth/register').send(credentials).expect(201);
    const response = await api()
      .post('/auth/register')
      .send({ ...credentials, email: 'MEMBER@example.com' })
      .expect(409);
    expect(response.body).toEqual({
      statusCode: 409,
      code: 'EMAIL_ALREADY_REGISTERED',
      message: expect.any(String),
    });
  });

  it.each([
    { ...credentials, role: 'admin' },
    { ...credentials, email: 'invalid-email' },
    { ...credentials, password: 'short' },
    { ...credentials, password: 'é'.repeat(37) },
  ])('rejects invalid registration data', async (body) => {
    const response = await api().post('/auth/register').send(body).expect(400);
    expect(response.body).toEqual({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: expect.any(String),
    });
  });

  it('returns the same unauthorized response for invalid credentials', async () => {
    await api().post('/auth/register').send(credentials).expect(201);
    const wrongPassword = await api()
      .post('/auth/login')
      .send({ ...credentials, password: 'different-password' })
      .expect(401);
    const unknownEmail = await api()
      .post('/auth/login')
      .send({ ...credentials, email: 'unknown@example.com' })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });
});
