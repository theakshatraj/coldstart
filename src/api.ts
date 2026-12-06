import type { ApiError, DashboardResponse } from '../shared/types.js';

export class DashboardError extends Error {
  constructor(message: string, readonly code?: ApiError['error']['code']) {
    super(message);
  }
}

export async function fetchDashboard(service: string | null, signal: AbortSignal): Promise<DashboardResponse> {
  const query = service === null ? '' : `?${new URLSearchParams({ service })}`;
  const response = await fetch(`/api/dashboard${query}`, { signal });

  if (!response.ok) {
    const body = await response.json().catch(() => null) as ApiError | null;
    throw new DashboardError(body?.error?.message ?? 'The usage data could not be loaded.', body?.error?.code);
  }

  return response.json() as Promise<DashboardResponse>;
}
