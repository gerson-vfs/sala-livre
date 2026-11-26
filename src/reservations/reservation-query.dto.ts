import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { MAX_DATABASE_INTEGER } from '../common/id-params.dto';
import { IsOffsetDateTime } from '../common/offset-date-time.decorator';
import { PaginationQuery } from '../common/pagination-query.dto';

export class ReservationQuery extends PaginationQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INTEGER)
  roomId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INTEGER)
  userId?: number;

  @IsOptional()
  @IsOffsetDateTime()
  from?: string;

  @IsOptional()
  @IsOffsetDateTime()
  to?: string;
}
