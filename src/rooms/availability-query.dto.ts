import { IsISO8601, Matches } from 'class-validator';

export class AvailabilityQuery {
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be in YYYY-MM-DD format.' })
  date!: string;
}
