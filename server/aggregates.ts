import type { Totals } from '../shared/types.js';
import type { UsageRecord } from './normalize.js';

export function errorRate(errors: number, requests: number) {
  return requests === 0 ? null : errors / requests * 100;
}

export function totals(records: readonly UsageRecord[], expectedDays: number): Totals {
  let requests = 0;
  let errors = 0;
  for (const row of records) {
    requests += row.requests;
    errors += row.errors;
  }
  return { requests, errors, errorRatePct: errorRate(errors, requests), observedDays: records.length, expectedDays };
}

export function median(values: number[]) {
  if (!values.length) return null;
  values.sort((left, right) => left - right);
  const middle = Math.floor(values.length / 2);
  return values.length % 2 ? values[middle] : values[middle - 1] / 2 + values[middle] / 2;
}
