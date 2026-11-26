import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { Roles } from '../auth/access';
import { IdParams } from '../common/id-params.dto';
import { PaginationQuery } from '../common/pagination-query.dto';
import { UserRole } from '../users/user.entity';
import { AvailabilityQuery } from './availability-query.dto';
import { AvailabilityService } from './availability.service';
import { CreateRoomDto, UpdateRoomDto } from './room.dto';
import { RoomsService } from './rooms.service';

@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly rooms: RoomsService,
    private readonly availability: AvailabilityService,
  ) {}

  @Get()
  list(@Query() query: PaginationQuery) {
    return this.rooms.list(query);
  }

  @Get(':id/availability')
  getAvailability(@Param() { id }: IdParams, @Query() { date }: AvailabilityQuery) {
    return this.availability.get(id, date);
  }

  @Post()
  @Roles(UserRole.Admin)
  create(@Body() fields: CreateRoomDto) {
    return this.rooms.create(fields);
  }

  @Patch(':id')
  @Roles(UserRole.Admin)
  update(@Param() { id }: IdParams, @Body() changes: UpdateRoomDto) {
    return this.rooms.update(id, changes);
  }

  @Patch(':id/deactivate')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  deactivate(@Param() { id }: IdParams) {
    return this.rooms.deactivate(id);
  }
}
