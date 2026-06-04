const SALON_OPEN = 9 * 60;
const SALON_CLOSE = 20 * 60;
const SLOT_INTERVAL = 30;

export function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutesToTime(time: string, mins: number): string {
  return minutesToTime(parseTimeToMinutes(time) + mins);
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a0 = parseTimeToMinutes(startA);
  const a1 = parseTimeToMinutes(endA);
  const b0 = parseTimeToMinutes(startB);
  const b1 = parseTimeToMinutes(endB);
  return a0 < b1 && b0 < a1;
}

export function generateDaySlots(durationMinutes: number): { start_time: string; end_time: string }[] {
  const slots: { start_time: string; end_time: string }[] = [];
  for (let t = SALON_OPEN; t + durationMinutes <= SALON_CLOSE; t += SLOT_INTERVAL) {
    slots.push({
      start_time: minutesToTime(t),
      end_time: minutesToTime(t + durationMinutes),
    });
  }
  return slots;
}

/** Parse YYYY-MM-DD as local calendar day (avoids UTC shift missing appointments). */
export function startOfDay(dateStr: string): Date {
  const s = dateStr.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(dateStr: string): Date {
  const s = dateStr.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d, 23, 59, 59, 999);
  }
  const d = new Date(dateStr);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Inclusive calendar-day range for Prisma DateTime filters */
export function calendarDayRange(dateStr: string) {
  return { gte: startOfDay(dateStr), lte: endOfDay(dateStr) };
}
