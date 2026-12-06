import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { evaluateAttention } from '../server/insights.js';
import { dashboard } from '../server/metrics.js';
import { normalize, type UsageRecord } from '../server/normalize.js';
import { calendarDate, dayNumber } from '../server/dates.js';

const first = '2026-01-01';
const end = '2026-01-14';

function fixture(service: string, before: Partial<UsageRecord>, after: Partial<UsageRecord>) {
  return Array.from({ length: 14 }, (_, index): UsageRecord => ({
    date: calendarDate(dayNumber(first) + index), service, region: 'test', requests: 1000,
    errors: 5, p95Ms: 100, costUsd: null, ...(index < 7 ? before : after),
  }));
}

function synthetic(records: UsageRecord[]) {
  return evaluateAttention(records, { services: [...new Set(records.map(({ service }) => service))], dataStart: first, dataEnd: end }, end);
}

const raw: unknown = JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url), 'utf8'));
const { records, meta, quality } = normalize(raw);
if (!meta) throw new Error('Missing fixture metadata');
const metadata = meta;
function real(endDate = '2026-10-30', service: string | null = null, startDate = calendarDate(dayNumber(endDate) - 6)) {
  return dashboard(records, metadata, quality, { startDate, endDate, service });
}

describe('attention thresholds and coverage', () => {
  it.each([
    ['error only', { errors: 20 }, ['errors']],
    ['latency only', { p95Ms: 175 }, ['latency']],
    ['both', { errors: 20, p95Ms: 175 }, ['errors', 'latency']],
    ['neither', { errors: 5, p95Ms: 100 }, []],
  ] as const)('classifies %s', (_label, after, reasons) => {
    const result = synthetic(fixture('alpha', {}, after));
    expect(result.statuses.get('alpha')).toBe(reasons.length ? 'attention' : 'stable');
    if (reasons.length) expect(result.items[0].reasons).toEqual(reasons);
    else expect(result.items).toEqual([]);
  });

  it('estimates 105 excess failures for a change from 0.5% to 2%', () => {
    const { items } = synthetic(fixture('alpha', {}, { errors: 20 }));
    expect(items[0]).toMatchObject({ recent: { errorRatePct: 2 }, baseline: { errorRatePct: 0.5 }, excessErrors: 105 });
  });

  it('requires both the relative and absolute floors independently', () => {
    const result = synthetic([
      ...fixture('relative', { errors: 1, p95Ms: 30 }, { errors: 2, p95Ms: 50 }),
      ...fixture('absolute', { errors: 10, p95Ms: 200 }, { errors: 13, p95Ms: 260 }),
    ]);
    expect([...result.statuses.values()]).toEqual(['stable', 'stable']);
  });

  it('flags exactly on both inclusive boundaries', () => {
    const { items } = synthetic(fixture('alpha', { requests: 2000, errors: 10 }, { requests: 2000, errors: 15, p95Ms: 150 }));
    expect(items[0].reasons).toEqual(['errors', 'latency']);
  });

  it('applies only absolute floors at zero baseline and omits ratios', () => {
    const { items, statuses } = synthetic([
      ...fixture('threshold', { requests: 2000, errors: 0, p95Ms: 0 }, { requests: 2000, errors: 5, p95Ms: 50 }),
      ...fixture('under', { errors: 0, p95Ms: 0 }, { errors: 2, p95Ms: 49 }),
    ]);
    expect(items).toHaveLength(1);
    expect(items[0].reasons).toEqual(['errors', 'latency']);
    expect(items[0].excessErrors).toBe(35);
    expect(items[0].message).not.toContain('×');
    expect(statuses.get('under')).toBe('stable');
  });

  it('marks a zero denominator insufficient unless latency independently flags', () => {
    const { items, statuses } = synthetic([
      ...fixture('quiet', { requests: 0, errors: 0 }, {}),
      ...fixture('slow', { requests: 0, errors: 0 }, { p95Ms: 160 }),
    ]);
    expect(statuses.get('quiet')).toBe('insufficient');
    expect(statuses.get('slow')).toBe('attention');
    expect(items[0]).toMatchObject({ service: 'slow', excessErrors: null, reasons: ['latency'] });
  });

  it('does not flag an unchanged finite latency when its relative threshold overflows', () => {
    const { items, statuses } = synthetic(fixture('alpha', { p95Ms: Number.MAX_VALUE }, { p95Ms: Number.MAX_VALUE }));
    expect(statuses.get('alpha')).toBe('stable');
    expect(items).toEqual([]);
  });

  it('keeps an absolute latency flag when the relative multiple is too large to display', () => {
    const { items } = synthetic(fixture('alpha', { p95Ms: Number.MIN_VALUE }, { p95Ms: 100 }));
    expect(items[0].reasons).toEqual(['latency']);
    expect(items[0].message).not.toMatch(/Infinity|∞/);
  });

  it('requires five observations in each window', () => {
    const rows = fixture('alpha', {}, { errors: 30, p95Ms: 180 });
    expect(synthetic(rows.slice(3)).statuses.get('alpha')).toBe('insufficient');
    expect(synthetic(rows.slice(2)).statuses.get('alpha')).toBe('attention');
  });

  it('requires five valid latencies and still allows an independent error flag', () => {
    const incomplete = (service: string, errors: number) => fixture(service, {}, { errors, p95Ms: 180 })
      .map((row, index) => index < 3 ? { ...row, p95Ms: null } : row);
    const { items, statuses } = synthetic([...incomplete('quiet', 5), ...incomplete('errors', 20)]);
    expect(statuses.get('quiet')).toBe('insufficient');
    expect(items[0]).toMatchObject({ service: 'errors', baseline: { days: 7, p95Days: 4 }, reasons: ['errors'] });
  });

  it('ranks by excess, then latency ratio, then name, with missing estimates last', () => {
    const { items } = synthetic([
      ...fixture('unknown', { requests: 0, errors: 0 }, { p95Ms: 200 }),
      ...fixture('negative', { errors: 10 }, { errors: 5, p95Ms: 200 }),
      ...fixture('z-tie', {}, { errors: 20, p95Ms: 175 }),
      ...fixture('lower-ratio', {}, { errors: 20, p95Ms: 160 }),
      ...fixture('a-tie', {}, { errors: 20, p95Ms: 175 }),
      ...fixture('highest', {}, { errors: 25, p95Ms: null }),
      ...fixture('missing-ratio', {}, { errors: 20, p95Ms: null }),
    ]);
    expect(items.map(({ service, excessErrors }) => [service, excessErrors])).toEqual([
      ['highest', 140], ['a-tie', 105], ['z-tie', 105], ['lower-ratio', 105], ['missing-ratio', 105],
      ['negative', -35], ['unknown', null],
    ]);
    expect(items.find(({ service }) => service === 'negative')?.message).not.toContain('more failed requests');
  });
});

describe('real dataset attention integration', () => {
  it('flags only search by default using the verified comparison', () => {
    const response = real();
    expect(response.kpis).toMatchObject({ attentionCount: 1, evaluatedServices: 8 });
    expect(response.services.filter(({ status }) => status === 'stable')).toHaveLength(7);
    expect(response.attention).toMatchObject({
      recent: { startDate: '2026-10-24', endDate: '2026-10-30' },
      baseline: { startDate: '2026-10-17', endDate: '2026-10-23' },
      insufficient: [], hiddenByFilter: 0,
    });
    expect(response.attention.items).toHaveLength(1);
    const [item] = response.attention.items;
    expect(item).toMatchObject({ service: 'search', reasons: ['errors', 'latency'], recent: { p95Ms: 1102 }, baseline: { p95Ms: 264 } });
    expect(item.recent.errorRatePct).toBeCloseTo(2.695083, 6);
    expect(item.baseline.errorRatePct).toBeCloseTo(0.840513, 6);
    expect(item.excessErrors).toBeCloseTo(29008.85451, 5);
  });

  it('evaluates globally and narrows the count, statuses and items to the selected service', () => {
    const search = real('2026-10-30','search');
    const ledger = real('2026-10-30','ledger');
    expect(search.kpis).toMatchObject({ attentionCount: 1, evaluatedServices: 1 });
    expect(search.attention.hiddenByFilter).toBe(0);
    expect(search.attention.items[0].service).toBe('search');
    expect(ledger.kpis).toMatchObject({ attentionCount: 0, evaluatedServices: 1 });
    expect(ledger.attention).toMatchObject({ items: [], hiddenByFilter: 1 });
    expect(ledger.services).toMatchObject([{ service: 'ledger', status: 'stable' }]);
  });

  it('keeps fixed attention windows when startDate changes', () => {
    const shortened = real('2026-10-30',null,'2026-10-29');
    expect(shortened.period.startDate).toBe('2026-10-29');
    expect(shortened.attention).toEqual(real().attention);
    expect(shortened.kpis.current.errors).not.toBe(real().kpis.current.errors);
  });

  it('reports insufficient on 10 October and outside coverage', () => {
    for (const date of ['2026-10-10', '2026-09-30', '2026-10-31']) {
      const response = real(date);
      expect(response.kpis).toMatchObject({ attentionCount: null, evaluatedServices: 0 });
      expect(response.attention.items).toEqual([]);
      expect(response.attention.insufficient).toEqual(metadata.services);
      expect(response.services.every(({ status }) => status === 'insufficient')).toBe(true);
    }
  });

  it('reports media-resize insufficient on 12 October with only four valid baseline p95 values', () => {
    const baseline = records.filter(({ service, date }) => service === 'media-resize' && date <= '2026-10-05');
    assertBaseline(baseline);
    const response = real('2026-10-12');
    expect(response.kpis).toMatchObject({ attentionCount: 0, evaluatedServices: 7 });
    expect(response.attention).toMatchObject({ items: [], insufficient: ['media-resize'] });
    expect(response.services.filter(({ status }) => status === 'stable')).toHaveLength(7);
    expect(response.services.find(({ service }) => service === 'media-resize')?.status).toBe('insufficient');
  });

  it('backtests 13–24 October with all services evaluable and no flags', () => {
    for (let day = 13; day <= 24; day++) {
      const response = real(`2026-10-${day}`);
      expect(response.kpis).toMatchObject({ attentionCount: 0, evaluatedServices: 8 });
      expect(response.attention.items).toEqual([]);
    }
  });

  it('backtests only search crossing both thresholds on every day from 25–30 October', () => {
    for (let day = 25; day <= 30; day++) {
      const response = real(`2026-10-${day}`);
      expect(response.kpis).toMatchObject({ attentionCount: 1, evaluatedServices: 8 });
      expect(response.attention.items.map(({ service, reasons }) => ({ service, reasons })))
        .toEqual([{ service: 'search', reasons: ['errors', 'latency'] }]);
    }
  });

  it('marks the attention KPI unavailable for an empty reporting selection even inside attention coverage', () => {
    const response = real('2026-10-19','web-gateway','2026-10-19');
    expect(response.kpis.current.observedDays).toBe(0);
    expect(response.kpis.attentionCount).toBeNull();
    expect(response.attention.recent.endDate).toBe('2026-10-19');
  });
});

function assertBaseline(rows: readonly UsageRecord[]) {
  expect(rows).toHaveLength(5);
  expect(rows.filter(({ p95Ms }) => p95Ms !== null)).toHaveLength(4);
}
