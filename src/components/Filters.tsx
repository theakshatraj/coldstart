import { ChevronDown, RotateCcw } from 'lucide-react';

interface Props {
  services: string[];
  service: string | null;
  onChange: (service: string | null) => void;
  onReset: () => void;
}

export default function Filters({ services, service, onChange, onReset }: Props) {
  return (
    <div className="filters">
      <div className="filter-field">
        <label htmlFor="service-filter">Service</label>
        <div className="select-wrap">
          <select id="service-filter" value={service ?? ''} disabled={!services.length}
            onChange={(event) => onChange(event.target.value || null)}>
            <option value="">All services</option>
            {services.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <ChevronDown aria-hidden="true" size={15} />
        </div>
      </div>
      <button type="button" className="button" onClick={onReset} disabled={service === null}>
        <RotateCcw aria-hidden="true" size={15} /> Reset
      </button>
    </div>
  );
}
