import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DateTime } from 'luxon';
import { LessThan, MoreThan, Repository } from 'typeorm';
import { BOOKING_TIME_ZONE, bookingWindow } from '../common/booking-window';
import { Reservation, ReservationStatus } from '../reservations/reservation.entity';
import { RoomStatus } from './room.entity';
import { RoomsService } from './rooms.service';

interface AvailableInterval {
  startAt: Date;
  endAt: Date;
}

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly rooms: RoomsService,
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
  ) {}

  async get(roomId: number, date: string) {
    const room = await this.rooms.get(roomId);
    const intervals: AvailableInterval[] = [];
    if (room.status === RoomStatus.Inactive) return { roomId, date, intervals };

    const localDay = DateTime.fromISO(date, { zone: BOOKING_TIME_ZONE });
    const { opensAt, closesAt } = bookingWindow(localDay);
    const occupied = await this.reservations.find({
      select: { startAt: true, endAt: true },
      where: {
        roomId,
        status: ReservationStatus.Active,
        startAt: LessThan(closesAt),
        endAt: MoreThan(opensAt),
      },
      order: { startAt: 'ASC' },
    });

    let cursor = opensAt;
    for (const { startAt, endAt } of occupied) {
      if (cursor < startAt) intervals.push({ startAt: cursor, endAt: startAt });
      if (cursor < endAt) cursor = endAt;
    }
    if (cursor < closesAt) intervals.push({ startAt: cursor, endAt: closesAt });
    return { roomId, date, intervals };
  }
}
