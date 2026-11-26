import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DateTime } from 'luxon';
import { DataSource, LessThan, MoreThan, Repository, type FindOptionsWhere } from 'typeorm';
import type { AuthenticatedUser } from '../auth/access';
import { ApiException } from '../common/api-exception';
import { bookingWindow } from '../common/booking-window';
import { Clock } from '../common/clock';
import { RESERVATION_OVERLAP_CONSTRAINT } from '../database/migrations/1760000000001-prevent-overlapping-reservations';
import { matchesPostgresError } from '../database/postgres-error';
import { Room, RoomStatus } from '../rooms/room.entity';
import { User, UserRole } from '../users/user.entity';
import { CreateReservationDto } from './create-reservation.dto';
import { ReservationQuery } from './reservation-query.dto';
import { Reservation, ReservationStatus } from './reservation.entity';

const MINUTE_MS = 60_000;

@Injectable()
export class ReservationsService {
  constructor(
    private readonly database: DataSource,
    private readonly clock: Clock,
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
  ) {}

  async create(userId: number, input: CreateReservationDto): Promise<Reservation> {
    const startAt = new Date(input.startAt);
    const endAt = new Date(input.endAt);
    const { roomId } = input;
    this.validateBookingWindow(startAt, endAt);

    try {
      return await this.database.transaction('READ COMMITTED', async (manager) => {
        // Lock in the same order for every booking: user, then room.
        const user = await manager.getRepository(User).findOne({
          select: { id: true },
          where: { id: userId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!user) {
          throw new ApiException(HttpStatus.UNAUTHORIZED, 'ACCOUNT_NOT_FOUND', 'The token account no longer exists.');
        }

        const room = await manager.getRepository(Room).findOne({
          where: { id: roomId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!room) {
          throw new ApiException(HttpStatus.NOT_FOUND, 'ROOM_NOT_FOUND', 'Room was not found.');
        }
        if (room.status === RoomStatus.Inactive) {
          throw new ApiException(HttpStatus.CONFLICT, 'ROOM_INACTIVE', 'Inactive rooms cannot be booked.');
        }

        const now = this.clock.now();
        if (startAt < now) {
          throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, 'RESERVATION_IN_PAST', 'Reservations cannot start in the past.');
        }

        const reservations = manager.getRepository(Reservation);
        const futureCount = await reservations.countBy({
          userId,
          status: ReservationStatus.Active,
          startAt: MoreThan(now),
        });
        if (futureCount >= 3) {
          throw new ApiException(
            HttpStatus.CONFLICT,
            'FUTURE_RESERVATION_LIMIT',
            'A user can have at most three active future reservations.',
          );
        }

        return reservations.save({ userId, roomId, startAt, endAt, status: ReservationStatus.Active });
      });
    } catch (error) {
      if (matchesPostgresError(error, '23P01', RESERVATION_OVERLAP_CONSTRAINT)) {
        throw new ApiException(
          HttpStatus.CONFLICT,
          'RESERVATION_OVERLAP',
          'The room already has an active reservation during this interval.',
        );
      }
      throw error;
    }
  }

  async list(actor: AuthenticatedUser, query: ReservationQuery) {
    const { roomId, userId, from, to } = query;
    const where: FindOptionsWhere<Reservation> = {};

    if (actor.role === UserRole.User) {
      if ([roomId, userId, from, to].some((filter) => filter !== undefined)) {
        throw new ApiException(HttpStatus.FORBIDDEN, 'RESERVATION_FILTERS_FORBIDDEN', 'Only administrators can filter reservations.');
      }
      where.userId = actor.id;
    } else {
      if (roomId !== undefined) where.roomId = roomId;
      if (userId !== undefined) where.userId = userId;

      if (from !== undefined || to !== undefined) {
        if (from === undefined || to === undefined || new Date(from) >= new Date(to)) {
          throw new ApiException(HttpStatus.BAD_REQUEST, 'INVALID_DATE_FILTER', 'Provide both from and to with from earlier than to.');
        }
        where.startAt = LessThan(new Date(to));
        where.endAt = MoreThan(new Date(from));
      }
    }

    const [items, total] = await this.reservations.findAndCount({
      where,
      order: { id: 'ASC' },
      skip: query.offset,
      take: query.limit,
    });
    return { items, page: query.page, limit: query.limit, total };
  }

  async cancel(actor: AuthenticatedUser, id: number): Promise<void> {
    await this.database.transaction(async (manager) => {
      const reservations = manager.getRepository(Reservation);
      const reservation = await reservations.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!reservation) {
        throw new ApiException(HttpStatus.NOT_FOUND, 'RESERVATION_NOT_FOUND', 'Reservation was not found.');
      }
      if (actor.role === UserRole.User && reservation.userId !== actor.id) {
        throw new ApiException(HttpStatus.FORBIDDEN, 'RESERVATION_FORBIDDEN', 'You can only cancel your own reservations.');
      }
      if (reservation.status === ReservationStatus.Cancelled) {
        throw new ApiException(HttpStatus.CONFLICT, 'RESERVATION_ALREADY_CANCELLED', 'The reservation is already cancelled.');
      }

      const notice = reservation.startAt.getTime() - this.clock.now().getTime();
      if (notice < 60 * MINUTE_MS) {
        throw new ApiException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'CANCELLATION_TOO_LATE',
          'Reservations must be cancelled at least one hour before they start.',
        );
      }

      await reservations.update(id, { status: ReservationStatus.Cancelled });
    });
  }

  private validateBookingWindow(startAt: Date, endAt: Date): void {
    const duration = endAt.getTime() - startAt.getTime();
    if (duration < 30 * MINUTE_MS || duration > 240 * MINUTE_MS) {
      throw new ApiException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_RESERVATION_DURATION',
        'Reservations must last between 30 minutes and four hours.',
      );
    }

    const { opensAt, closesAt } = bookingWindow(DateTime.fromJSDate(startAt));
    if (startAt < opensAt || endAt > closesAt) {
      throw new ApiException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'OUTSIDE_BOOKING_HOURS',
        'Reservations must start and end between 07:00 and 20:00 on the same local day.',
      );
    }
  }
}
