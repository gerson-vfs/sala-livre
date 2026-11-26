import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiException } from '../common/api-exception';
import { PaginationQuery } from '../common/pagination-query.dto';
import { CreateRoomDto, UpdateRoomDto } from './room.dto';
import { Room, RoomStatus } from './room.entity';

@Injectable()
export class RoomsService {
  constructor(@InjectRepository(Room) private readonly rooms: Repository<Room>) {}

  create(fields: CreateRoomDto): Promise<Room> {
    return this.rooms.save(this.rooms.create({ ...fields, status: RoomStatus.Active }));
  }

  async list(query: PaginationQuery) {
    const [items, total] = await this.rooms.findAndCount({
      order: { id: 'ASC' },
      skip: query.offset,
      take: query.limit,
    });
    return { items, page: query.page, limit: query.limit, total };
  }

  async update(id: number, changes: UpdateRoomDto): Promise<Room> {
    if (Object.values(changes).every((value) => value === undefined)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', 'Provide at least one room field.');
    }

    const result = await this.rooms.update(id, changes);
    if (!result.affected) throw this.notFound();
    return this.get(id);
  }

  async deactivate(id: number): Promise<void> {
    const result = await this.rooms.update(id, { status: RoomStatus.Inactive });
    if (!result.affected) throw this.notFound();
  }

  async get(id: number): Promise<Room> {
    const room = await this.rooms.findOneBy({ id });
    if (!room) throw this.notFound();
    return room;
  }

  private notFound(): ApiException {
    return new ApiException(HttpStatus.NOT_FOUND, 'ROOM_NOT_FOUND', 'Room was not found.');
  }
}
