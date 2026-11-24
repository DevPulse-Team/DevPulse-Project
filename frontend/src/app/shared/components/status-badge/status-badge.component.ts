import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type MonitorStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span
      [ngClass]="badgeClass"
      class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium"
    >
      <span [ngClass]="dotClass" class="w-1.5 h-1.5 rounded-full animate-pulse"></span>
      {{ label }}
    </span>
  `
})
export class StatusBadgeComponent {
  readonly status = input<MonitorStatus>('UNKNOWN');
  readonly size = input<'sm' | 'md'>('sm');

  get label(): string {
    return this.status() || 'UNKNOWN';
  }

  get badgeClass(): string {
    switch (this.status()) {
      case 'UP':
        return 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300';
      case 'DEGRADED':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300';
      case 'DOWN':
        return 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300';
      case 'UNKNOWN':
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  }

  get dotClass(): string {
    switch (this.status()) {
      case 'UP':
        return 'bg-green-500';
      case 'DEGRADED':
        return 'bg-yellow-500';
      case 'DOWN':
        return 'bg-red-500';
      case 'UNKNOWN':
      default:
        return 'bg-gray-400';
    }
  }
}
