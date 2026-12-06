import { CalendarDays } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DashboardResponse } from '../../shared/types.js';
import { formatDay, formatPeriod, formatRate } from '../format.js';

const strokes = [
  { color: '#2563b9' }, { color: '#783eb7', dash: '6 3' }, { color: '#087e70' },
  { color: '#ad285f', dash: '3 2' }, { color: '#a45113', dash: '7 3' }, { color: '#496589', dash: '2 3' },
  { color: '#3d6d29' }, { color: '#3942a4', dash: '8 3 2 3' },
];

export default function TrendChart({ data }: { data: DashboardResponse }) {
  const { series, seriesPeriod, period, meta, filters, kpis } = data;
  if (!seriesPeriod) return null;

  const services = filters.service === null ? meta.services : [filters.service];
  const flagged = new Set(data.attention.items.map(({ service }) => service));
  const lines = services.map((service) => {
    const stroke = strokes[meta.services.indexOf(service) % strokes.length] ?? strokes[0];
    return { service, ...stroke, flagged: flagged.has(service) };
  });
  const byDay = new Map<string, { date: string; rates: Record<string, number | null> }>();
  for (const point of series) {
    const row = byDay.get(point.date) ?? { date: point.date, rates: Object.create(null) as Record<string, number | null> };
    row.rates[point.service] = point.errorRatePct;
    byDay.set(point.date, row);
  }
  const points = [...byDay.values()];
  const selectionStart = period.startDate < seriesPeriod.startDate ? seriesPeriod.startDate : period.startDate;
  const hasContext = selectionStart > seriesPeriod.startDate;

  return (
    <section className="panel trend" aria-labelledby="trend-heading">
      <div className="section-heading trend-heading">
        <div>
          <h2 id="trend-heading">Daily error rate</h2>
          <p>{hasContext ? 'Earlier days are context only and are excluded from the reported figures.' : 'Daily observations for the selected reporting period.'}</p>
        </div>
        <div className="chart-period">
          <span><CalendarDays size={15} aria-hidden="true" /> {formatPeriod(seriesPeriod)}</span>
          <span><i aria-hidden="true" /> Selected {formatPeriod(period)}</span>
        </div>
      </div>
      <ul className="chart-legend" aria-label="Chart services">
        {lines.map(({ service, color, dash, flagged: emphasized }) => (
          <li key={service}>
            <svg width="17" height="8" aria-hidden="true">
              <line x1="0" y1="4" x2="17" y2="4" stroke={color} strokeWidth="2" strokeDasharray={dash} />
            </svg>
            {service}{emphasized && <span className="sr-only">, needs attention</span>}
          </li>
        ))}
      </ul>
      <div className="chart-frame">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 240 }}>
          <LineChart data={points} margin={{ top: 10, right: 20, bottom: 2, left: 0 }}
            accessibilityLayer aria-label="Daily error rates in percent by service">
            <CartesianGrid vertical={false} stroke="#e6ebf2" />
            <XAxis dataKey="date" tickFormatter={formatDay} tickLine={false} axisLine={{ stroke: '#dbe3ee' }}
              tick={{ fill: '#526279', fontSize: 11 }} tickMargin={11} minTickGap={24} />
            <YAxis tickFormatter={(value: number) => `${value}%`} width={46} tickLine={false} axisLine={false}
              tick={{ fill: '#526279', fontSize: 11 }} domain={[0, 'auto']} />
            <ReferenceArea x1={selectionStart} x2={period.endDate} fill="#4773d1" fillOpacity={0.12} stroke="none" />
            <Tooltip labelFormatter={(date) => formatDay(String(date))}
              formatter={(value, name) => [typeof value === 'number' ? formatRate(value) : 'Unavailable', name]}
              contentStyle={{ border: '1px solid #d9e2ef', borderRadius: 8, fontSize: 12 }} />
            {lines.map(({ service, color, dash, flagged: emphasized }) => (
              <Line key={service} id={`service-line-${service}`} name={service}
                dataKey={(point: (typeof points)[number]) => point.rates[service] ?? null}
                type="linear" stroke={color} strokeDasharray={dash}
                strokeWidth={emphasized ? 3 : 2} strokeOpacity={flagged.size > 0 && !emphasized ? 0.55 : 1}
                dot={false} activeDot={{ r: 4 }} connectNulls={false} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="chart-summary">
        {filters.service ?? 'All services'} · {formatPeriod(period)} · {kpis.current.errorRatePct === null ? 'Error rate unavailable' : `${formatRate(kpis.current.errorRatePct)} error rate`}.
      </p>
    </section>
  );
}
