import type { DashboardResponse, Period, Totals } from '../shared/types.js';
import { errorRate, median, totals } from './aggregates.js';
import { calendarDate, dayNumber } from './dates.js';
import { evaluateAttention } from './insights.js';
import type { UsageRecord } from './normalize.js';

type Filters = DashboardResponse['filters'];
type Meta = DashboardResponse['meta'];
type Quality = DashboardResponse['quality'];

function rateChange(current: Totals, previous: Totals | null) {
  const before = previous?.errorRatePct;
  return current.errorRatePct === null || before == null ? null : current.errorRatePct - before;
}

export function dashboard(
  records: readonly UsageRecord[], meta: Meta, quality: Quality, filters: Filters,
): DashboardResponse {
  const { startDate, endDate } = filters;
  const period = { startDate, endDate };
  const firstDay = dayNumber(meta.dataStart);
  const startDay = dayNumber(startDate);
  const endDay = dayNumber(endDate);
  const days = endDay - startDay + 1;
  const previousPeriod: Period | null = startDay - days < firstDay ? null : {
    startDate: calendarDate(startDay - days),
    endDate: calendarDate(startDay - 1),
  };

  const selectedServices = filters.service === null ? meta.services : [filters.service];
  const selected = filters.service === null ? records : records.filter((row) => row.service === filters.service);
  const currentRows = selected.filter((row) => row.date >= startDate && row.date <= endDate);
  const previousRows = previousPeriod
    ? selected.filter((row) => row.date >= previousPeriod.startDate && row.date <= previousPeriod.endDate)
    : [];
  const expectedDays = days * selectedServices.length;
  const current = totals(currentRows, expectedDays);
  const previous = previousPeriod ? totals(previousRows, expectedDays) : null;

  const { recent, baseline, statuses, items: allItems } = evaluateAttention(records, meta, endDate);
  const items = filters.service === null ? allItems : allItems.filter((item) => item.service === filters.service);
  const insufficient = selectedServices.filter((service) => statuses.get(service) === 'insufficient');
  const evaluatedServices = selectedServices.length - insufficient.length;

  const services = selectedServices.map((service) => {
    const rows = currentRows.filter((row) => row.service === service);
    const current = totals(rows, days);
    const previous = previousPeriod ? totals(previousRows.filter((row) => row.service === service), days) : null;
    const latencies = rows.flatMap(({ p95Ms }) => p95Ms === null ? [] : [p95Ms]);
    const costs = rows.flatMap(({ costUsd }) => costUsd === null ? [] : [costUsd]);
    const costUsd = costs.reduce((sum, cost) => sum + cost, 0);
    return {
      service,
      status: statuses.get(service) ?? 'insufficient',
      region: selected.find((row) => row.service === service && row.region !== 'unknown')?.region ?? 'unknown',
      current,
      errorRateChangePts: rateChange(current, previous),
      typicalP95Ms: median(latencies),
      costUsd: costs.length && Number.isFinite(costUsd) ? costUsd : null,
      costDays: costs.length,
    };
  });

  const series: DashboardResponse['series'] = [];
  const seriesStart = Math.max(firstDay, Math.min(startDay, endDay - 13));
  const seriesPeriod = seriesStart > endDay ? null : { startDate: calendarDate(seriesStart), endDate };
  const byDate = new Map<string, Map<string, UsageRecord>>();
  for (const row of selected) {
    if (!seriesPeriod || row.date < seriesPeriod.startDate || row.date > endDate) continue;
    const daily = byDate.get(row.date) ?? new Map<string, UsageRecord>();
    daily.set(row.service, row);
    byDate.set(row.date, daily);
  }
  for (let day = seriesStart; day <= endDay; day++) {
    const date = calendarDate(day);
    for (const service of selectedServices) {
      const row = byDate.get(date)?.get(service);
      series.push({
        date, service,
        errorRatePct: row ? errorRate(row.errors, row.requests) : null,
        p95Ms: row?.p95Ms ?? null,
      });
    }
  }

  return {
    meta, filters, period, previousPeriod,
    attention: { recent, baseline, items, insufficient, hiddenByFilter: allItems.length - items.length },
    kpis: {
      attentionCount: current.observedDays > 0 && evaluatedServices > 0 ? items.length : null,
      evaluatedServices,
      current,
      previous,
      errorRateChangePts: rateChange(current, previous),
      failedRequestsChangePct: current.observedDays > 0 && previous && previous.errors > 0
        ? (current.errors - previous.errors) / previous.errors * 100
        : null,
    },
    services, seriesPeriod, series, quality,
  };
}
