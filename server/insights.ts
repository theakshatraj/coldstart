import type { Attention, DashboardResponse, Period, ServiceRow, Window } from '../shared/types.js';
import { median, totals } from './aggregates.js';
import { calendarDate, dayNumber } from './dates.js';
import type { UsageRecord } from './normalize.js';

function windowStats(rows: readonly UsageRecord[], period: Period) {
  const window = rows.filter(({ date }) => date >= period.startDate && date <= period.endDate);
  const latencies = window.flatMap(({ p95Ms }) => p95Ms === null ? [] : [p95Ms]);
  const { requests, errors, errorRatePct, observedDays } = totals(window, 7);
  const summary: Window = { errorRatePct, p95Ms: median(latencies), days: observedDays, p95Days: latencies.length };
  return { summary, requests, errors };
}

function crosses(recent: number, baseline: number, floor: number) {
  const threshold = Math.max(baseline + floor, 1.5 * baseline);
  // Allow floating-point roundoff at inclusive boundaries, without rounding input metrics.
  if (!Number.isFinite(threshold)) return false;
  return recent >= threshold || threshold - recent <= Number.EPSILON * Math.max(recent, threshold) * 4;
}

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const changeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function message(item: Omit<Attention, 'message'>, recent: Period, baseline: Period) {
  const period = ({ startDate, endDate }: Period) => shortDate.formatRange(new Date(startDate), new Date(endDate));
  const change = (current: number, previous: number, unit: string) => {
    const ratio = current / previous;
    const multiplier = Number.isFinite(ratio) ? `, ${ratio.toFixed(2)}× baseline` : '';
    return `+${changeNumber.format(current - previous)} ${unit}${multiplier}`;
  };
  const signals: string[] = [];
  const { errorRatePct: recentRate, p95Ms: recentP95 } = item.recent;
  const { errorRatePct: baselineRate, p95Ms: baselineP95 } = item.baseline;
  if (item.reasons.includes('errors') && recentRate !== null && baselineRate !== null) {
    signals.push(`error rate rose from ${baselineRate.toFixed(2)}% to ${recentRate.toFixed(2)}% (${change(recentRate, baselineRate, 'percentage points')})`);
  }
  if (item.reasons.includes('latency') && recentP95 !== null && baselineP95 !== null) {
    signals.push(`typical daily p95 rose from ${changeNumber.format(baselineP95)} ms to ${changeNumber.format(recentP95)} ms (${change(recentP95, baselineP95, 'ms')})`);
  }
  const inspect = item.reasons.includes('errors')
    ? item.reasons.includes('latency') ? 'errors and slow requests' : 'errors'
    : 'slow requests';
  return `${item.service} · ${signals.join(' and ')}. ${period(recent)} compared with ${period(baseline)}. Inspect recent ${item.service} ${inspect}.`;
}

function descendingNullable(left: number | null, right: number | null) {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return right - left;
}

export function evaluateAttention(
  records: readonly UsageRecord[], meta: DashboardResponse['meta'], endDate: string,
) {
  const end = dayNumber(endDate);
  const recent = { startDate: calendarDate(end - 6), endDate };
  const baseline = { startDate: calendarDate(end - 13), endDate: calendarDate(end - 7) };
  const statuses = new Map<string, ServiceRow['status']>();
  const ranked: { item: Attention; latencyRatio: number | null }[] = [];

  for (const service of meta.services) {
    if (endDate < meta.dataStart || endDate > meta.dataEnd) {
      statuses.set(service, 'insufficient');
      continue;
    }

    const rows = records.filter((row) => row.service === service);
    const current = windowStats(rows, recent);
    const previous = windowStats(rows, baseline);
    const now = current.summary;
    const before = previous.summary;
    const errorEvaluable = now.days >= 5 && before.days >= 5 && now.errorRatePct !== null && before.errorRatePct !== null;
    const latencyEvaluable = now.p95Days >= 5 && before.p95Days >= 5 && now.p95Ms !== null && before.p95Ms !== null;
    const reasons: Attention['reasons'] = [];
    if (errorEvaluable && crosses(now.errorRatePct!, before.errorRatePct!, 0.25)) reasons.push('errors');
    if (latencyEvaluable && crosses(now.p95Ms!, before.p95Ms!, 50)) reasons.push('latency');

    if (!reasons.length) {
      statuses.set(service, errorEvaluable && latencyEvaluable ? 'stable' : 'insufficient');
      continue;
    }

    const item = {
      service, reasons, recent: now, baseline: before,
      excessErrors: errorEvaluable ? current.errors - previous.errors / previous.requests * current.requests : null,
    };
    const latencyRatio = latencyEvaluable && before.p95Ms !== 0 ? now.p95Ms! / before.p95Ms! : null;
    ranked.push({ item: { ...item, message: message(item, recent, baseline) }, latencyRatio });
    statuses.set(service, 'attention');
  }

  ranked.sort((left, right) =>
    descendingNullable(left.item.excessErrors, right.item.excessErrors)
    || descendingNullable(left.latencyRatio, right.latencyRatio)
    || left.item.service.localeCompare(right.item.service));
  return { recent, baseline, statuses, items: ranked.map(({ item }) => item) };
}
