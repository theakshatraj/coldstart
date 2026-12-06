const dayMs = 86_400_000;

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function dayNumber(date: string): number {
  return Date.parse(date) / dayMs;
}

export function calendarDate(day: number): string {
  return new Date(day * dayMs).toISOString().split('T')[0];
}
