import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export const MAX_DATABASE_INTEGER = 2_147_483_647;

export class IdParams {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INTEGER)
  id!: number;
}
