import { TEST_DAY } from './test-app';

export function atLocal(time: string, day = TEST_DAY): string {
  const withSeconds = time.length === 5 ? `${time}:00` : time;
  return `${day}T${withSeconds}-03:00`;
}
