import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dashboard } from '../server/metrics.js';
import { normalize } from '../server/normalize.js';

function compute(input: unknown, startDate: string, endDate: string, service: string | null = null) {
  const { records, meta, quality } = normalize(input);
  if (!meta) throw new Error('Test fixture has no accepted records.');
  return dashboard(records, meta, quality, { startDate, endDate, service });
}

const raw: unknown = JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url), 'utf8'));
const sample = [
  { date: '2024-02-27', service: 'alpha', region: 'east', requests: 900, errors: 0, p95_ms: 1, cost_usd: 30 },
  { date: '2024-02-28', service: 'alpha', region: 'east', requests: 100, errors: 0, p95_ms: 2, cost_usd: 40 },
  { date: '2024-02-29', service: 'alpha', region: 'east', requests: 1000, errors: 10, p95_ms: 20, cost_usd: 3 },
  { date: '2024-03-01', service: 'alpha', region: 'east', requests: 100, errors: 10, p95_ms: 40, cost_usd: null },
  { date: '2024-03-01', service: 'beta', region: 'west', requests: 0, errors: 0, p95_ms: 100, cost_usd: 0 },
];

describe('dashboard metrics', () => {
  it('uses inclusive leap-day windows and weighted rates, with context outside the KPIs', () => {
    const result = compute(sample, '2024-02-29', '2024-03-01', 'alpha');
    expect(result.previousPeriod).toEqual({ startDate: '2024-02-27', endDate: '2024-02-28' });
    expect(result.kpis.current).toMatchObject({ requests: 1100, errors: 20, observedDays: 2, expectedDays: 2 });
    expect(result.kpis.current.errorRatePct).toBeCloseTo(1.81818, 5);
    expect(result.kpis.previous).toMatchObject({ requests: 1000, errors: 0, errorRatePct: 0 });
    expect(result.kpis.errorRateChangePts).toBeCloseTo(1.81818, 5);
    expect(result.kpis.failedRequestsChangePct).toBeNull();
    expect(result.services).toMatchObject([{ service: 'alpha', typicalP95Ms: 30, costUsd: 3, costDays: 1 }]);
    expect(result.series).toEqual([
      { date: '2024-02-27', service: 'alpha', errorRatePct: 0, p95Ms: 1 },
      { date: '2024-02-28', service: 'alpha', errorRatePct: 0, p95Ms: 2 },
      { date: '2024-02-29', service: 'alpha', errorRatePct: 1, p95Ms: 20 },
      { date: '2024-03-01', service: 'alpha', errorRatePct: 10, p95Ms: 40 },
    ]);
  });

  it('keeps a cost total unavailable when finite observations cannot be summed into a finite value', () => {
    const rows = sample.slice(0, 2).map((row) => ({ ...row, cost_usd: Number.MAX_VALUE }));
    const result = compute(rows, '2024-02-27', '2024-02-28');
    expect(result.services[0]).toMatchObject({ costUsd: null, costDays: 2 });
  });

  it('returns null rate for zero requests and keeps measured zero cost', () => {
    const result = compute(sample, '2024-03-01', '2024-03-01', 'beta');
    expect(result.kpis.current).toEqual({ requests: 0, errors: 0, errorRatePct: null, observedDays: 1, expectedDays: 1 });
    expect(result.services[0]).toMatchObject({ typicalP95Ms: 100, costUsd: 0, costDays: 1 });
    expect(result.series.at(-1)).toMatchObject({ errorRatePct: null, p95Ms: 100 });
  });

  it('keeps a date after coverage null and withholds changes when the selection is empty', () => {
    const result = compute(sample, '2024-03-02', '2024-03-02', 'alpha');
    expect(result.kpis).toMatchObject({
      current: { requests: 0, errors: 0, errorRatePct: null, observedDays: 0, expectedDays: 1 },
      previous: { errors: 10 }, errorRateChangePts: null, failedRequestsChangePct: null,
    });
    expect(result.services[0]).toMatchObject({ typicalP95Ms: null, costUsd: null, costDays: 0 });
    expect(result.series.at(-1)).toEqual({ date: '2024-03-02', service: 'alpha', errorRatePct: null, p95Ms: null });
  });

  it('returns no series or earlier period when the selected range precedes coverage', () => {
    const result = compute(sample, '2024-02-01', '2024-02-07');
    expect(result).toMatchObject({ series: [], seriesPeriod: null, previousPeriod: null });
    expect(result.kpis.current).toMatchObject({ observedDays: 0, expectedDays: 14, errorRatePct: null });
  });

  it('matches independently verified real totals, comparisons, chart extent and gap', () => {
    const result = compute(raw, '2026-10-24', '2026-10-30');
    expect(result.previousPeriod).toEqual({ startDate: '2026-10-17', endDate: '2026-10-23' });
    expect(result.kpis.current).toMatchObject({ requests: 10_454_127, errors: 62_655, observedDays: 56, expectedDays: 56 });
    expect(result.kpis.previous).toMatchObject({ requests: 9_890_466, errors: 34_393, observedDays: 55, expectedDays: 56 });
    expect(result.kpis.current.errorRatePct).toBeCloseTo(0.599333, 6);
    expect(result.kpis.previous?.errorRatePct).toBeCloseTo(0.347739, 6);
    expect(result.kpis.errorRateChangePts).toBeCloseTo(0.251594, 6);
    expect(result.kpis.failedRequestsChangePct).toBeCloseTo(82.1737, 4);
    expect(result.seriesPeriod).toEqual({ startDate: '2026-10-17', endDate: '2026-10-30' });
    expect(result.series).toHaveLength(112);
    expect(result.series).toContainEqual({ date: '2026-10-19', service: 'web-gateway', errorRatePct: null, p95Ms: null });
  });

  it('clamps early chart context and leaves an incomplete baseline unavailable', () => {
    const result = compute(raw, '2026-09-29', '2026-10-05');
    expect(result.seriesPeriod).toEqual({ startDate: '2026-10-01', endDate: '2026-10-05' });
    expect(result.series).toHaveLength(40);
    expect(result.previousPeriod).toBeNull();
    expect(result.kpis.current).toMatchObject({ observedDays: 40, expectedDays: 56 });
  });

  it('keeps selected dates beyond the 14-day chart context visible', () => {
    const result = compute(raw, '2026-10-05', '2026-10-30', 'search');
    expect(result.seriesPeriod).toEqual({ startDate: '2026-10-05', endDate: '2026-10-30' });
    expect(result.series).toHaveLength(26);
  });
});
