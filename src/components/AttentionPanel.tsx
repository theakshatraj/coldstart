import { CircleAlert } from 'lucide-react';
import type { Attention, DashboardResponse } from '../../shared/types.js';
import { formatCount, formatLatency, formatPeriod, formatRate } from '../format.js';

function AdditionalEvidence({ item }: { item: Attention }) {
  const { recent, baseline, reasons, excessErrors } = item;
  return (
    <div className="attention-evidence">
      {!reasons.includes('errors') && <span>Error rate: {baseline.errorRatePct === null ? 'Unavailable' : formatRate(baseline.errorRatePct)} → {recent.errorRatePct === null ? 'Unavailable' : formatRate(recent.errorRatePct)}</span>}
      {!reasons.includes('latency') && <span>Typical daily p95: {baseline.p95Ms === null ? 'Unavailable' : formatLatency(baseline.p95Ms)} → {recent.p95Ms === null ? 'Unavailable' : formatLatency(recent.p95Ms)}</span>}
      {excessErrors === null ? <span>Estimated excess failed requests unavailable</span> : (
        <span>
          {reasons.includes('errors') ? 'Estimated excess failed requests' : 'Estimated failure difference from baseline rate'}:
          {' '}<strong>{formatCount(Math.round(excessErrors))}</strong>
        </span>
      )}
    </div>
  );
}

export default function AttentionPanel({ attention, onInspect }: {
  attention: DashboardResponse['attention'];
  onInspect: (service: string) => void;
}) {
  const { recent, baseline, items, insufficient, hiddenByFilter } = attention;

  return (
    <section className="panel attention-panel" aria-labelledby="attention-heading">
      <div className="section-heading">
        <h2 id="attention-heading">Deterioration signals</h2>
        <p>Fixed seven-day windows · Recent <strong>{formatPeriod(recent)}</strong> · Baseline <strong>{formatPeriod(baseline)}</strong></p>
        <p>Heuristic thresholds: at least 1.5× baseline and an increase of 0.25 percentage points for errors or 50 ms for latency. A zero baseline uses the absolute threshold.</p>
      </div>
      {items.length > 0 && <ul className="attention-items">
        {items.map((item) => (
          <li key={item.service} className="attention-item">
            <div>
              <div className="attention-item-title">
                <h3>{item.service}</h3>
                <span className="service-status status-attention"><CircleAlert size={13} aria-hidden="true" /> Attention</span>
              </div>
              <p>{item.message}</p>
              <AdditionalEvidence item={item} />
            </div>
            <button type="button" className="button inspect-button" aria-label={`Inspect ${item.service}`} onClick={() => onInspect(item.service)}>Inspect service</button>
          </li>
        ))}
      </ul>}
      {hiddenByFilter > 0 && <p className="attention-note">{hiddenByFilter} other flagged {hiddenByFilter === 1 ? 'service' : 'services'} hidden by the filter.</p>}
      {insufficient.length > 0 && <p className="attention-note">Insufficient observations to classify {insufficient.join(', ')}.</p>}
      {items.length === 0 && hiddenByFilter === 0 && insufficient.length === 0 && (
        <p className="attention-note">No service crossed the attention thresholds. This rule measures changes in errors and latency and cannot establish service health.</p>
      )}
    </section>
  );
}
