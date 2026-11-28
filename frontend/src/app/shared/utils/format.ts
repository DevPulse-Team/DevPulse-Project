import { format, formatDistanceToNowStrict } from 'date-fns';

/** Display helpers. Missing data renders as an em dash, never as a fabricated number. */
export const NONE = '—';

export function formatMs(value: number | null | undefined): string {
  if (value === null || value === undefined) return NONE;
  return value >= 10000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`;
}

export function formatPct(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined) return NONE;
  return `${Number(value).toFixed(digits)}%`;
}

export function formatAgo(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  return `${formatDistanceToNowStrict(new Date(iso))} ago`;
}

export type RangeKey = '1h' | '24h' | '7d' | '30d';

export const RANGES: { key: RangeKey; label: string; long: string }[] = [
  { key: '1h', label: '1h', long: 'the last hour' },
  { key: '24h', label: '24h', long: 'the last 24 hours' },
  { key: '7d', label: '7d', long: 'the last 7 days' },
  { key: '30d', label: '30d', long: 'the last 30 days' }
];

export function rangeLong(range: string): string {
  return RANGES.find(r => r.key === range)?.long ?? range;
}

/** Axis label for a time bucket, precise enough for the selected range. */
export function bucketLabel(iso: string, range: string): string {
  const date = new Date(iso);
  return range === '1h' || range === '24h' ? format(date, 'HH:mm') : format(date, 'MMM d HH:mm');
}
