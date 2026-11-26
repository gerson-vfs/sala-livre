import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { Clock } from './common/clock';
import { databaseOptions } from './database/database-options';
import { RoomsModule } from './rooms/rooms.module';

@Module({
  imports: [TypeOrmModule.forRootAsync({ useFactory: databaseOptions }), AuthModule, RoomsModule],
  providers: [
    Clock,
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    },
  ],
})
export class AppModule {}
