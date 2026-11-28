import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Severity: amber warning, red critical. Always text + glyph, never colour alone. */
@Component({
  selector: 'app-severity-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-1.5 text-sm font-medium" [class]="critical() ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300'">
      <svg class="h-3.5 w-3.5" viewBox="0 0 14 14" aria-hidden="true">
        @if (critical()) { <path d="M7 1.5 13 12.5H1L7 1.5Z" fill="currentColor"/> } @else { <path d="M7 1.8 12.4 12H1.6L7 1.8Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/> }
      </svg>
      {{ critical() ? 'Critical' : 'Warning' }}
    </span>
  `
})
export class SeverityBadgeComponent {
  readonly severity = input<'WARNING' | 'CRITICAL' | string | null | undefined>('WARNING');
  readonly critical = computed(() => this.severity() === 'CRITICAL');
}

/** Lifecycle: open (needs attention), acknowledged (someone is on it), resolved. */
@Component({
  selector: 'app-lifecycle-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset" [class]="tone()">
      <span class="signal-dot h-1.5 w-1.5" [class]="dot()" aria-hidden="true"></span>{{ label() }}
    </span>
  `
})
export class LifecycleBadgeComponent {
  readonly status = input<'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | string>('OPEN');
  readonly label = computed(() => ({ OPEN: 'Open', ACKNOWLEDGED: 'Acknowledged', RESOLVED: 'Resolved' } as Record<string, string>)[this.status()] ?? this.status());
  readonly tone = computed(() => {
    switch (this.status()) {
      case 'OPEN': return 'bg-white text-red-700 ring-red-600/40 dark:bg-transparent dark:text-red-300 dark:ring-red-400/40';
      case 'ACKNOWLEDGED': return 'bg-primary-50 text-primary-700 ring-primary-600/20 dark:bg-primary-900/30 dark:text-primary-300 dark:ring-primary-400/25';
      default: return 'bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/30 dark:text-green-300 dark:ring-green-400/25';
    }
  });
  readonly dot = computed(() => (this.status() === 'OPEN' ? 'bg-red-500' : this.status() === 'ACKNOWLEDGED' ? 'bg-primary-500' : 'bg-green-500'));
}
