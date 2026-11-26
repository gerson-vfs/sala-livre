import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles, type AuthenticatedUser } from '../auth/access';
import { IdParams } from '../common/id-params.dto';
import { UserRole } from '../users/user.entity';
import { CreateReservationDto } from './create-reservation.dto';
import { ReservationQuery } from './reservation-query.dto';
import { ReservationsService } from './reservations.service';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Post()
  @Roles(UserRole.User)
  create(@CurrentUser() user: AuthenticatedUser, @Body() input: CreateReservationDto) {
    return this.reservations.create(user.id, input);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ReservationQuery) {
    return this.reservations.list(user, query);
  }

  @Patch(':id/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@CurrentUser() user: AuthenticatedUser, @Param() { id }: IdParams) {
    return this.reservations.cancel(user, id);
  }
}
