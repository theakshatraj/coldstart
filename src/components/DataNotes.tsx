import { Info } from 'lucide-react';
import type { DashboardResponse } from '../../shared/types.js';
import { formatCount } from '../format.js';

export default function DataNotes({ quality }: { quality: DashboardResponse['quality'] }) {
  return (
    <p className="data-note">
      <Info size={16} aria-hidden="true" />
      <span><strong>Data quality</strong> · {formatCount(quality.rawRows)} raw records, {formatCount(quality.acceptedRows)} accepted. See the project README for cleaning decisions.</span>
    </p>
  );
}
