import { IsInt, Max, Min } from 'class-validator';
import { MAX_DATABASE_INTEGER } from '../common/id-params.dto';
import { IsOffsetDateTime } from '../common/offset-date-time.decorator';

export class CreateReservationDto {
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INTEGER)
  roomId!: number;

  @IsOffsetDateTime()
  startAt!: string;

  @IsOffsetDateTime()
  endAt!: string;
}
