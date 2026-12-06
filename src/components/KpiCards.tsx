import { Activity, ArrowDown, ArrowUp, CircleAlert } from 'lucide-react';
import type { DashboardResponse, Totals } from '../../shared/types.js';
import { formatChange, formatCount, formatCoverage, formatPeriod, formatRate } from '../format.js';

interface CardProps {
  id: string;
  title: string;
  icon: typeof Activity;
  current: Totals;
  previous: Totals | null;
  previousLabel: string | null;
  change: number | null;
  kind: 'rate' | 'count';
}

function KpiCard({ id, title, icon: Icon, current, previous, previousLabel, change, kind }: CardProps) {
  function value(totals: Totals) {
    if (!totals.observedDays) return 'Unavailable';
    if (kind === 'count') return formatCount(totals.errors);
    return totals.errorRatePct === null ? 'Unavailable' : formatRate(totals.errorRatePct);
  }

  const comparison = change === null ? null : formatChange(change, kind === 'rate' ? 'pp' : '%');

  return (
    <article className="panel kpi" aria-labelledby={id}>
      <div className="kpi-heading">
        <h2 id={id}>{title}</h2>
        <span className="metric-icon"><Icon size={17} aria-hidden="true" /></span>
      </div>
      <div className="kpi-reading">
        <strong>{value(current)}</strong>
        {comparison && (
          <span className={`change change-${comparison.direction}`}
            title={kind === 'rate' ? 'Change in percentage points' : 'Relative change in failed requests'}>
            {comparison.direction === 'up' && <><ArrowUp size={13} aria-hidden="true" /><span className="sr-only">Increase </span></>}
            {comparison.direction === 'down' && <><ArrowDown size={13} aria-hidden="true" /><span className="sr-only">Decrease </span></>}
            {change === 0 ? 'No change' : comparison.text}
          </span>
        )}
      </div>
      <p className="coverage">{formatCoverage(current)} observed</p>
      <div className="kpi-baseline">
        {previous && previousLabel ? (
          <>
            <div><span>Previous period</span> <strong>{value(previous)}</strong></div>
            <div className="baseline-coverage"><span>{previousLabel}</span><span>{formatCoverage(previous)} observed</span></div>
            {change === null && <p>Change unavailable</p>}
          </>
        ) : <p>No earlier period to compare</p>}
      </div>
    </article>
  );
}

export default function KpiCards({ data }: { data: DashboardResponse }) {
  const { current, previous, errorRateChangePts, failedRequestsChangePct } = data.kpis;
  const { attentionCount, evaluatedServices } = data.kpis;
  const { recent, baseline, insufficient } = data.attention;
  const previousLabel = data.previousPeriod ? formatPeriod(data.previousPeriod) : null;

  return (
    <div className="kpi-grid">
      <article className="panel kpi" aria-labelledby="attention-kpi">
        <div className="kpi-heading">
          <h2 id="attention-kpi">Needs attention</h2>
          <span className={attentionCount ? 'metric-icon metric-icon-attention' : 'metric-icon'}><CircleAlert size={17} aria-hidden="true" /></span>
        </div>
        <div className="kpi-reading"><strong>{attentionCount === null ? 'Unavailable' : `${attentionCount} of ${evaluatedServices}`}</strong></div>
        <p className="coverage">{insufficient.length ? `${insufficient.length} ${insufficient.length === 1 ? 'service has' : 'services have'} insufficient data` : 'Services crossing the attention thresholds'}</p>
        <div className="kpi-baseline attention-kpi-windows">
          <span>Recent <strong>{formatPeriod(recent)}</strong></span>
          <span>Baseline <strong>{formatPeriod(baseline)}</strong></span>
        </div>
      </article>
      <KpiCard id="error-rate-kpi" title="Error rate" icon={Activity} current={current}
        previous={previous} previousLabel={previousLabel} change={errorRateChangePts} kind="rate" />
      <KpiCard id="failed-requests-kpi" title="Failed requests" icon={CircleAlert} current={current}
        previous={previous} previousLabel={previousLabel} change={failedRequestsChangePct} kind="count" />
    </div>
  );
}
