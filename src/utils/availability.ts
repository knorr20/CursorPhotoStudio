import type { Booking } from '../types/booking';
import { getTimeValue } from './bookingCalculations';
import { MIN_BOOKING_HOURS, TIME_SLOTS } from './studioHours';

export type Selection = { date: string; start: string; end: string };
export type Busy = Pick<Booking, 'date' | 'startTime' | 'endTime' | 'status'>;

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

export function studioTime(now = new Date()) {
  const p = Object.fromEntries(clock.formatToParts(now).map(({type, value}) => [type, value]));
  return { date: [p.year, p.month, p.day].join('-'), minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export function firstOfMonth(date: string) {
  const [year, month] = date.split('-').map(Number);
  return new Date(year, month - 1, 1);
}

export function moveMonth(current: Date, delta: number) {
  return new Date(current.getFullYear(), current.getMonth() + delta, 1);
}

// An end at the next rental's start is valid. The end itself is never billed.
export function available(
  bookings: Busy[], date: string, start: string, end: string, now = studioTime(),
) {
  const from = TIME_SLOTS.indexOf(start);
  const to = TIME_SLOTS.indexOf(end);
  if (date < now.date || from < 0 || to - from < MIN_BOOKING_HOURS) return false;
  const a = getTimeValue(start);
  const b = getTimeValue(end);
  if (date === now.date && a <= now.minutes) return false;
  return !bookings.some(slot => slot.date === date && slot.status !== 'cancelled'
    && a < getTimeValue(slot.endTime) && b > getTimeValue(slot.startTime));
}
