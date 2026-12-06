import { isDeepStrictEqual } from 'node:util';
import type { DashboardResponse } from '../shared/types.js';
import { calendarDate, dayNumber, isCalendarDate } from './dates.js';

export interface UsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95Ms: number | null;
  costUsd: number | null;
}

type Candidate = {
  raw: Record<string, unknown>;
  date: string;
  service: string;
  rawService: string;
  requests: number;
  errors: number;
};

function validCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function normalize(input: unknown) {
  if (!Array.isArray(input)) throw new Error('The usage dataset must be a JSON array.');

  const quality: DashboardResponse['quality'] = {
    rawRows: input.length,
    acceptedRows: 0,
    duplicatesDropped: 0,
    quarantined: [],
    nulledValues: [],
    missing: [],
  };
  const groups = new Map<string, Candidate[]>();

  for (const item of input as unknown[]) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      quality.quarantined.push({ date: null, service: null, reason: 'Expected an object' });
      continue;
    }

    const raw = item as Record<string, unknown>;
    const { date, service: rawService, requests, errors } = raw;
    function quarantine(reason: string) {
      quality.quarantined.push({
        date: typeof date === 'string' ? date : null,
        service: typeof rawService === 'string' ? rawService : null,
        reason,
      });
    }

    if (!isCalendarDate(date)) {
      quarantine('Invalid calendar date');
      continue;
    }
    if (typeof rawService !== 'string' || !rawService.trim()) {
      quarantine('Missing or invalid service');
      continue;
    }
    if (!validCount(requests) || !validCount(errors) || errors > requests) {
      quarantine('Invalid request or error counts');
      continue;
    }

    const service = rawService.trim().toLowerCase();
    const key = JSON.stringify([date, service]);
    const group = groups.get(key) ?? [];
    if (group.some((candidate) => isDeepStrictEqual(candidate.raw, raw))) {
      quality.duplicatesDropped++;
      continue;
    }
    group.push({ raw, date, service, rawService, requests, errors });
    groups.set(key, group);
  }

  const records: UsageRecord[] = [];
  const normalizedServices: { date: string; rawService: string; service: string }[] = [];
  for (const group of groups.values()) {
    const canonical = group.filter((candidate) => candidate.rawService === candidate.service);
    const accepted = group.length === 1 ? group[0] : canonical.length === 1 ? canonical[0] : undefined;
    for (const { raw, date, service, rawService, requests, errors } of group) {
      if (accepted?.raw !== raw) {
        quality.quarantined.push({ date, service: rawService, reason: 'Conflicting service/date record' });
        continue;
      }

      function measurement(field: 'p95_ms' | 'cost_usd') {
        const value = raw[field];
        if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
        const reason = value === null ? 'Null value' : value === undefined ? 'Missing value' : 'Invalid value';
        quality.nulledValues.push({ date, service, field, reason });
        return null;
      }

      if (rawService !== service) normalizedServices.push({ date, rawService, service });
      const region = typeof raw.region === 'string' && raw.region.trim() ? raw.region.trim() : 'unknown';
      records.push({ date, service, region, requests, errors, p95Ms: measurement('p95_ms'), costUsd: measurement('cost_usd') });
    }
  }

  records.sort((left, right) => left.date.localeCompare(right.date) || left.service.localeCompare(right.service));
  quality.acceptedRows = records.length;
  const services = [...new Set(records.map(({ service }) => service))].sort();
  const first = records[0];
  const last = records.at(-1);
  const meta = first && last ? { services, dataStart: first.date, dataEnd: last.date } : null;

  if (meta) {
    const observed = new Set(records.map(({ date, service }) => JSON.stringify([date, service])));
    for (let day = dayNumber(meta.dataStart); day <= dayNumber(meta.dataEnd); day++) {
      const date = calendarDate(day);
      for (const service of services) {
        if (!observed.has(JSON.stringify([date, service]))) quality.missing.push({ date, service });
      }
    }
  }

  return { records, meta, quality, normalizedServices };
}
