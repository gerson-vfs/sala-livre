import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches } from 'class-validator';

const OFFSET_DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

export function IsOffsetDateTime(): PropertyDecorator {
  return applyDecorators(
    IsISO8601({ strict: true, strictSeparator: true }),
    Matches(OFFSET_DATE_TIME, { message: '$property must be an ISO 8601 timestamp with an offset.' }),
  );
}
