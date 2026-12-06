import { useEffect, useState } from 'react';
import { CalendarDays, CircleAlert, Snowflake } from 'lucide-react';
import type { DashboardResponse } from '../shared/types.js';
import { DashboardError, fetchDashboard } from './api.js';
import AttentionPanel from './components/AttentionPanel.js';
import DataNotes from './components/DataNotes.js';
import Filters from './components/Filters.js';
import KpiCards from './components/KpiCards.js';
import ServiceTable from './components/ServiceTable.js';
import TrendChart from './components/TrendChart.js';
import { formatPeriod } from './format.js';

interface Request {
  service: string | null;
}

export default function App() {
  const [request, setRequest] = useState<Request>({ service: null });
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [settled, setSettled] = useState<{ request: Request; error?: DashboardError }>({ request: { service: null } });
  const busy = settled.request !== request;
  const error = busy ? undefined : settled.error;
  const invalidFilter = error?.code === 'UNKNOWN_SERVICE' || error?.code === 'INVALID_PARAMETER' || error?.code === 'INVALID_RANGE';
  const empty = data?.kpis.current.observedDays === 0;
  const reset = () => setRequest({ service: null });

  useEffect(() => {
    const controller = new AbortController();
    void fetchDashboard(request.service, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setData(result);
      setSettled({ request });
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      const error = failure instanceof DashboardError ? failure : new DashboardError('The usage data could not be loaded.');
      setSettled({ request, error });
    });
    return () => controller.abort();
  }, [request]);

  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <div className="brand">
            <span className="brand-icon"><Snowflake size={22} aria-hidden="true" /></span>
            <div><strong>ColdStart</strong><p>Your first look at what needs attention.</p></div>
          </div>
          {data && <div className="dataset">
            <span className="historical"><CalendarDays size={14} aria-hidden="true" /> Historical data</span>
            <span>{formatPeriod({ startDate: data.meta.dataStart, endDate: data.meta.dataEnd })}</span>
          </div>}
        </div>
      </header>
      <main className="shell dashboard">
        <section className="overview" aria-labelledby="overview-title">
          <div>
            <h1 id="overview-title">Operations overview</h1>
            <p>Review service performance and what changed since the previous period.</p>
            {data && <p className="reporting-period"><CalendarDays size={15} aria-hidden="true" /> Reporting period <strong>{formatPeriod(data.period)}</strong></p>}
          </div>
          <Filters service={request.service} services={data?.meta.services ?? []}
            onChange={(service) => setRequest({ service })} onReset={reset} />
        </section>
        {busy && <p className={data ? 'update-message' : 'panel state-panel'} role="status">
          {data ? `Updating usage data · showing ${data.filters.service ?? 'all services'} until the request completes.` : 'Loading usage data…'}
        </p>}
        {error && (
          <div className="panel state-panel error-panel" role="alert">
            <CircleAlert aria-hidden="true" size={20} />
            <div><strong>{invalidFilter ? 'Invalid filter' : 'Usage data unavailable'}</strong><p>{error.message}</p></div>
            <button type="button" className="button" onClick={invalidFilter ? reset : () => setRequest({ ...request })}>
              {invalidFilter ? 'Reset' : 'Retry'}
            </button>
          </div>
        )}
        {data && !error && (
          <div className={busy ? 'results is-busy' : 'results'} aria-busy={busy}>
            {empty ? (
              <div className="panel state-panel" role="status">
                <strong>No records for these filters</strong>
                <button type="button" className="button" onClick={reset}>Reset</button>
              </div>
            ) : (
              <>
                <KpiCards data={data} />
                <AttentionPanel attention={data.attention} onInspect={(service) => setRequest({ service })} />
                <TrendChart data={data} />
                <ServiceTable data={data} />
              </>
            )}
            <DataNotes quality={data.quality} />
          </div>
        )}
      </main>
    </>
  );
}
