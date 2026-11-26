import { DateTime } from 'luxon';

export const BOOKING_TIME_ZONE = 'America/Fortaleza';

export function bookingWindow(day: DateTime): { opensAt: Date; closesAt: Date } {
  const localDay = day.setZone(BOOKING_TIME_ZONE).startOf('day');
  return {
    opensAt: localDay.set({ hour: 7 }).toJSDate(),
    closesAt: localDay.set({ hour: 20 }).toJSDate(),
  };
}
