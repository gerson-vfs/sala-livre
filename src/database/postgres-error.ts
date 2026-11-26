import { QueryFailedError } from 'typeorm';

export function matchesPostgresError(error: unknown, code: string, constraint: string): boolean {
  if (!(error instanceof QueryFailedError)) return false;

  const driverError = error.driverError as { code?: string; constraint?: string };
  return driverError.code === code && driverError.constraint === constraint;
}
