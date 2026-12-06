import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type ErrorRequestHandler, type Response } from 'express';
import type { ApiError, DashboardResponse, HealthResponse } from '../shared/types.js';
import { calendarDate, dayNumber, isCalendarDate } from './dates.js';
import { dashboard } from './metrics.js';
import { normalize } from './normalize.js';

const dataPath = new URL('../data/service-usage.json', import.meta.url);
const { records, meta, quality, normalizedServices } = normalize(JSON.parse(readFileSync(dataPath, 'utf8')));
if (!meta) throw new Error('The usage dataset contains no accepted records.');
for (const { date, rawService, service } of normalizedServices) {
  console.info(`Normalized service ${JSON.stringify(rawService)} to ${JSON.stringify(service)} on ${date}`);
}

export const app = express();
// Parse array and object forms so known parameters can reject them explicitly.
app.set('query parser', 'extended');

function apiError(response: Response<ApiError>, status: number, code: string, message: string) {
  response.status(status).json({ error: { code, message } });
}

app.get('/api/health', (_request, response: Response<HealthResponse>) => {
  response.json({ status: 'ok', records: records.length });
});

app.get('/api/dashboard', (request, response: Response<DashboardResponse | ApiError>) => {
  const { service, startDate, endDate } = request.query;
  if (service !== undefined && (typeof service !== 'string' || !service.trim())) {
    return apiError(response, 400, 'INVALID_PARAMETER', 'service must be a single non-empty string.');
  }
  if ((startDate !== undefined && !isCalendarDate(startDate))
      || (endDate !== undefined && !isCalendarDate(endDate))) {
    return apiError(response, 400, 'INVALID_PARAMETER', 'Dates must be single valid YYYY-MM-DD values.');
  }
  if (service !== undefined && !meta.services.includes(service)) {
    return apiError(response, 400, 'UNKNOWN_SERVICE', 'Unknown service.');
  }

  const end = endDate ?? meta.dataEnd;
  const start = startDate ?? calendarDate(dayNumber(end) - 6);
  if (!isCalendarDate(start) || start > end || dayNumber(end) - dayNumber(start) >= 366) {
    return apiError(response, 400, 'INVALID_RANGE', 'The range must contain between 1 and 366 calendar days.');
  }

  response.json(dashboard(records, meta, quality, { service: service ?? null, startDate: start, endDate: end }));
});

app.use('/api', (_request, response) => {
  apiError(response, 404, 'NOT_FOUND', 'Unknown API route.');
});

const distPath = fileURLToPath(new URL('../dist/', import.meta.url));
if (existsSync(distPath)) app.use(express.static(distPath));

const internalError: ErrorRequestHandler = (_error, _request, response, next) => {
  if (response.headersSent) return next(_error);
  apiError(response, 500, 'INTERNAL', 'An unexpected error occurred.');
};
app.use(internalError);
