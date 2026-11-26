import { Body, Controller, Post } from '@nestjs/common';
import { CurrentUser, Roles, type AuthenticatedUser } from '../auth/access';
import { UserRole } from '../users/user.entity';
import { CreateReservationDto } from './create-reservation.dto';
import { ReservationsService } from './reservations.service';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Post()
  @Roles(UserRole.User)
  create(@CurrentUser() user: AuthenticatedUser, @Body() input: CreateReservationDto) {
    return this.reservations.create(user.id, input);
  }
}
