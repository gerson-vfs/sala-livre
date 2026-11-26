import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { MAX_DATABASE_INTEGER } from './id-params.dto';

export class PaginationQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INTEGER)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  get offset(): number {
    return (this.page - 1) * this.limit;
  }
}
