import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AppModule } from '../app.module';
import { UserRole } from '../users/user.entity';
import { AuthService } from './auth.service';
import { CredentialsDto } from './credentials.dto';

async function createAdmin(): Promise<void> {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD.');
  }

  const credentials = plainToInstance(CredentialsDto, {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  const errors = validateSync(credentials);
  if (errors.length) {
    throw new Error(errors.flatMap((error) => Object.values(error.constraints ?? {})).join('. '));
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const user = await app.get(AuthService).register(credentials, UserRole.Admin);
    console.log(`Administrator created: ${user.email}`);
  } finally {
    await app.close();
  }
}

void createAdmin().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Administrator creation failed.');
  process.exitCode = 1;
});
