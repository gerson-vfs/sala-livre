import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { Roles } from '../auth/access';
import { IdParams } from '../common/id-params.dto';
import { PaginationQuery } from '../common/pagination-query.dto';
import { UserRole } from '../users/user.entity';
import { CreateRoomDto, UpdateRoomDto } from './room.dto';
import { RoomsService } from './rooms.service';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get()
  list(@Query() query: PaginationQuery) {
    return this.rooms.list(query);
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
