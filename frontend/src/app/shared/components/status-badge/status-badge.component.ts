import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type MonitorStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';

const LABELS: Record<MonitorStatus, string> = { UP: 'Up', DEGRADED: 'Degraded', DOWN: 'Down', UNKNOWN: 'Unknown' };

/** Status is never colour alone: each badge carries a glyph and a text label. */
@Component({
  selector: 'app-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset" [class]="tone()">
      <svg class="h-3 w-3 shrink-0" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        @switch (status()) {
          @case ('UP') { <path d="M2.5 6.2 5 8.5l4.5-5"/> }
          @case ('DEGRADED') { <path d="M6 2.5v4M6 9.2v.1"/> }
          @case ('DOWN') { <path d="m3 3 6 6M9 3 3 9"/> }
          @default { <path d="M3 6h6"/> }
        }
      </svg>
      {{ label() }}
    </span>
  `
})
export class StatusBadgeComponent {
  readonly status = input<MonitorStatus>('UNKNOWN');
  readonly size = input<'sm' | 'md'>('sm');

  readonly label = computed(() => LABELS[this.status() ?? 'UNKNOWN'] ?? 'Unknown');

  readonly tone = computed(() => {
    switch (this.status()) {
      case 'UP':
        return 'bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/40 dark:text-green-300 dark:ring-green-400/25';
      case 'DEGRADED':
        return 'bg-amber-50 text-amber-700 ring-amber-600/25 dark:bg-amber-900/40 dark:text-amber-300 dark:ring-amber-400/25';
      case 'DOWN':
        return 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/40 dark:text-red-300 dark:ring-red-400/25';
      default:
        return 'bg-gray-100 text-gray-600 ring-gray-500/20 dark:bg-gray-700 dark:text-gray-300 dark:ring-gray-400/20';
    }
  });
}
