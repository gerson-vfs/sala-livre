import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcryptjs';
import type { DataSource } from 'typeorm';
import { Room, RoomStatus } from '../../src/rooms/room.entity';
import { User, UserRole } from '../../src/users/user.entity';

export async function createActor(
  context: { app: INestApplication; database: DataSource },
  role = UserRole.User,
  email = `${role}@example.com`,
) {
  const user = await context.database.getRepository(User).save({
    email,
    passwordHash: await hash('fixture-password', 4),
    role,
  });
  const token = context.app.get(JwtService).sign({ sub: user.id, role: user.role });
  return { id: user.id, token };
}

export function createRoom(database: DataSource, status = RoomStatus.Active) {
  return database.getRepository(Room).save({
    name: 'Maple',
    capacity: 6,
    location: 'Second floor',
    status,
  });
}
