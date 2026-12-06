import type { Period, Totals } from '../shared/types.js';

const integer = new Intl.NumberFormat('en-US');
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const formatCount = (value: number) => integer.format(value);
export const formatRate = (value: number) => `${value.toFixed(2)}%`;
export const formatCost = (value: number) => currency.format(value);
export const formatLatency = (value: number) => `${decimal.format(value)} ms`;
export const formatDay = (value: string) => shortDate.format(new Date(value));
export const formatPeriod = (period: Period) => fullDate.formatRange(new Date(period.startDate), new Date(period.endDate));
export const formatCoverage = (totals: Totals) => `${formatCount(totals.observedDays)}/${formatCount(totals.expectedDays)} service-days`;

export function formatChange(value: number, unit: 'pp' | '%') {
  const rounded = Math.abs(value).toFixed(unit === 'pp' ? 2 : 1);
  const direction = Number(rounded) === 0 ? 'flat' : value > 0 ? 'up' : 'down';
  const sign = direction === 'up' ? '+' : direction === 'down' ? '−' : '';
  const suffix = unit === 'pp' ? ' pp' : '%';
  return { direction, text: `${sign}${rounded}${suffix}` };
}
