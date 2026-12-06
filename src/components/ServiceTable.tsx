import { ArrowDown, CircleAlert, CircleMinus, Minus } from 'lucide-react';
import type { DashboardResponse, ServiceRow } from '../../shared/types.js';
import { formatChange, formatCost, formatCount, formatLatency, formatRate } from '../format.js';

function unavailable() {
  return <span className="unavailable" aria-label="Unavailable" title="Unavailable">—</span>;
}

const statusLabels = {
  attention: { label: 'Attention', Icon: CircleAlert },
  stable: { label: 'Stable', Icon: Minus },
  insufficient: { label: 'Insufficient', Icon: CircleMinus },
};

function Status({ status }: { status: ServiceRow['status'] }) {
  const { label, Icon } = statusLabels[status];
  return <span className={`service-status status-${status}`}><Icon size={13} aria-hidden="true" />{label}</span>;
}

function RateChange({ value }: { value: number | null }) {
  if (value === null) return <td>{unavailable()}</td>;
  const { text, direction } = formatChange(value, 'pp');
  return <td className={direction === 'flat' ? undefined : `text-${direction}`}>{text}</td>;
}

export default function ServiceTable({ data }: { data: DashboardResponse }) {
  const attentionRank = new Map(data.attention.items.map(({ service }, index) => [service, index]));
  const rows = [...data.services].sort((left, right) =>
    (attentionRank.get(left.service) ?? attentionRank.size) - (attentionRank.get(right.service) ?? attentionRank.size)
    || (right.current.errorRatePct ?? -1) - (left.current.errorRatePct ?? -1) || left.service.localeCompare(right.service),
  );

  return (
    <section className="panel service-panel" aria-labelledby="services-heading">
      <div className="section-heading">
        <h2 id="services-heading">Service performance</h2>
        <p>Error rates and changes for the selected reporting period.</p>
      </div>
      <div className="table-scroll" role="region" aria-label="Service performance table" tabIndex={0}>
        <table>
          <caption className="sr-only">Service performance with flagged services first, then highest current error rates</caption>
          <thead><tr>
            <th scope="col">Service</th><th scope="col">Status</th><th scope="col">Region</th>
            <th scope="col">Error rate <ArrowDown size={12} aria-hidden="true" /></th>
            <th scope="col">Change</th><th scope="col">Typical daily p95</th>
            <th scope="col">Failed requests</th><th scope="col">Total requests</th><th scope="col">Cost</th>
          </tr></thead>
          <tbody>
            {rows.map(({ service, region, current, errorRateChangePts, typicalP95Ms, costUsd, costDays, status }) => (
              <tr key={service}>
                <th scope="row">{service}</th>
                <td><Status status={status} /></td>
                <td>{region}</td>
                <td className="rate-cell">{current.errorRatePct === null ? unavailable() : formatRate(current.errorRatePct)}</td>
                <RateChange value={errorRateChangePts} />
                <td>{typicalP95Ms === null ? unavailable() : formatLatency(typicalP95Ms)}</td>
                <td>{current.observedDays ? formatCount(current.errors) : unavailable()}</td>
                <td>{current.observedDays ? formatCount(current.requests) : unavailable()}</td>
                <td>
                  {costUsd === null ? unavailable() : formatCost(costUsd)}
                  {costDays < current.expectedDays && <small>{costDays} of {current.expectedDays} days</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
