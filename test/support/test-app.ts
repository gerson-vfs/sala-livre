import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { Clock } from '../../src/common/clock';

// 06:00 in America/Fortaleza. Tests use the same clock regardless of the host time zone.
export const TEST_NOW = '2030-06-10T09:00:00.000Z';

export function useTestApp() {
  let app: INestApplication | undefined;
  let database: DataSource;

  beforeAll(async () => {
    const url = process.env.DATABASE_URL;
    if (!url || new URL(url).pathname !== '/sala_livre_test') {
      throw new Error('Set DATABASE_URL to a dedicated sala_livre_test database.');
    }

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Clock)
      .useValue({ now: () => new Date(TEST_NOW) })
      .compile();
    app = module.createNestApplication();
    database = app.get(DataSource);
    await database.runMigrations();
    await app.init();
  });

  beforeEach(async () => {
    if (app) {
      await database.query('TRUNCATE reservations, rooms, users RESTART IDENTITY');
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  return {
    get app(): INestApplication {
      if (!app) throw new Error('The test application was not initialized.');
      return app;
    },
    get database(): DataSource {
      return database;
    },
  };
}
