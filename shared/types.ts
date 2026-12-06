export interface HealthResponse {
  status: 'ok';
  records: number;
}

export interface Totals {
  requests: number;
  errors: number;
  errorRatePct: number | null;
  observedDays: number;
  expectedDays: number;
}

export interface Period {
  startDate: string;
  endDate: string;
}

export interface Window {
  errorRatePct: number | null;
  p95Ms: number | null;
  days: number;
  p95Days: number;
}

export interface Attention {
  service: string;
  reasons: ('errors' | 'latency')[];
  recent: Window;
  baseline: Window;
  excessErrors: number | null;
  message: string;
}

export interface ServiceRow {
  status: 'attention' | 'stable' | 'insufficient';
  service: string;
  region: string;
  current: Totals;
  errorRateChangePts: number | null;
  typicalP95Ms: number | null;
  costUsd: number | null;
  costDays: number;
}

export interface DashboardResponse {
  meta: { services: string[]; dataStart: string; dataEnd: string };
  filters: { service: string | null } & Period;
  period: Period;
  previousPeriod: Period | null;
  kpis: {
    attentionCount: number | null;
    evaluatedServices: number;
    current: Totals;
    previous: Totals | null;
    errorRateChangePts: number | null;
    failedRequestsChangePct: number | null;
  };
  attention: {
    recent: Period;
    baseline: Period;
    items: Attention[];
    insufficient: string[];
    hiddenByFilter: number;
  };
  services: ServiceRow[];
  seriesPeriod: Period | null;
  series: { date: string; service: string; errorRatePct: number | null; p95Ms: number | null }[];
  quality: {
    rawRows: number;
    acceptedRows: number;
    duplicatesDropped: number;
    quarantined: { date: string | null; service: string | null; reason: string }[];
    nulledValues: { date: string; service: string; field: string; reason: string }[];
    missing: { date: string; service: string }[];
  };
}

export interface ApiError {
  error: { code: string; message: string };
}
