import { Module } from '@nestjs/common';
import { Clock } from '../common/clock';
import { ReservationsController } from './reservations.controller';
import { ReservationsService } from './reservations.service';

@Module({
  controllers: [ReservationsController],
  providers: [Clock, ReservationsService],
})
export class ReservationsModule {}
