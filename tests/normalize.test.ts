import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalize } from '../server/normalize.js';

function sample(overrides: Record<string, unknown> = {}) {
  return { date: '2024-02-29', service: 'alpha', region: 'east', requests: 100, errors: 1, p95_ms: 20, cost_usd: 3, ...overrides };
}

describe('normalize', () => {
  it('drops only exact raw duplicates and keeps the canonical row in a conflict', () => {
    const canonical = sample();
    const reordered = Object.fromEntries(Object.entries(canonical).reverse());
    const alias = sample({ service: ' ALPHA ', requests: 80 });
    const result = normalize([alias, canonical, reordered]);
    expect(result.records).toMatchObject([{ service: 'alpha', requests: 100 }]);
    expect(result.quality).toMatchObject({
      rawRows: 3, acceptedRows: 1, duplicatesDropped: 1,
      quarantined: [{ date: '2024-02-29', service: ' ALPHA ', reason: 'Conflicting service/date record' }],
    });
  });

  it.each([
    [sample(), sample({ extra: true })],
    [sample({ service: 'Alpha' }), sample({ service: ' ALPHA ' })],
  ])('quarantines the full conflict when there is no unique canonical row', (left, right) => {
    const { records, quality } = normalize([left, right]);
    expect(records).toEqual([]);
    expect(quality.duplicatesDropped).toBe(0);
    expect(quality.quarantined).toHaveLength(2);
  });

  it('normalizes a standalone alias, labels unknown regions and reports calendar gaps', () => {
    const { records, normalizedServices, quality } = normalize([
      sample({ date: '2024-03-02' }),
      sample({ service: ' ALPHA ', region: ' ' }),
    ]);
    expect(records.map(({ date, service, region }) => [date, service, region])).toEqual([
      ['2024-02-29', 'alpha', 'unknown'], ['2024-03-02', 'alpha', 'east'],
    ]);
    expect(normalizedServices).toEqual([{ date: '2024-02-29', rawService: ' ALPHA ', service: 'alpha' }]);
    expect(quality.missing).toEqual([{ date: '2024-03-01', service: 'alpha' }]);
  });

  it('quarantines malformed records, invalid calendar dates, and invalid counts', () => {
    const { records, quality } = normalize([
      null, [], 1, {}, sample({ date: '2023-02-29' }), sample({ date: '2024-2-29' }),
      sample({ service: ' ' }), sample({ requests: '100' }), sample({ requests: -1 }),
      sample({ errors: 0.5 }), sample({ errors: 101 }), sample({ requests: 2 ** 53 }),
      sample({ requests: 0, errors: 0 }),
    ]);
    expect(records).toMatchObject([{ requests: 0, errors: 0 }]);
    expect(quality.quarantined).toHaveLength(12);
    expect(quality.quarantined[0]).toMatchObject({ date: null, service: null });
    expect(quality.quarantined[4]).toMatchObject({ date: '2023-02-29', service: 'alpha' });
    expect(() => normalize({})).toThrow('must be a JSON array');
  });

  it('nulls invalid or missing measurements while retaining zeros and valid counts', () => {
    const { records, quality } = normalize([
      sample({ p95_ms: null, cost_usd: -1 }),
      sample({ date: '2024-03-01', p95_ms: Infinity, cost_usd: undefined }),
      sample({ date: '2024-03-02', p95_ms: '0', cost_usd: NaN }),
      sample({ date: '2024-03-03', p95_ms: 0, cost_usd: 0 }),
    ]);
    expect(records.map(({ requests, errors, p95Ms, costUsd }) => [requests, errors, p95Ms, costUsd])).toEqual([
      [100, 1, null, null], [100, 1, null, null], [100, 1, null, null], [100, 1, 0, 0],
    ]);
    expect(quality.nulledValues).toHaveLength(6);
  });

  it('verifies the real dataset cleaning counts and identifiers', () => {
    const raw: unknown = JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url), 'utf8'));
    const { records, quality } = normalize(raw);
    expect(records).toHaveLength(239);
    expect(quality).toMatchObject({
      rawRows: 241, acceptedRows: 239, duplicatesDropped: 1,
      quarantined: [{ date: '2026-10-19', service: 'Payments-API' }],
      missing: [{ date: '2026-10-19', service: 'web-gateway' }],
    });
    expect(quality.nulledValues).toMatchObject([
      { date: '2026-10-05', service: 'media-resize', field: 'p95_ms' },
      { date: '2026-10-09', service: 'search', field: 'cost_usd' },
      { date: '2026-10-15', service: 'auth-api', field: 'p95_ms' },
    ]);
    expect(records.find(({ date, service }) => date === '2026-10-19' && service === 'payments-api')?.requests).toBe(95_398);
  });
});
