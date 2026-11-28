import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Inline failure with a retry, and the server trace id for support. */
@Component({
  selector: 'app-error-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="panel flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center" role="alert">
      <span class="signal-dot bg-red-500" aria-hidden="true"></span>
      <div class="flex-1">
        <p class="text-sm font-medium text-gray-900 dark:text-white">{{ title() }}</p>
        <p class="text-sm text-gray-600 dark:text-gray-300">{{ message() }}</p>
        @if (traceId()) {
          <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">Reference {{ traceId() }}</p>
        }
      </div>
      <button type="button" class="btn btn-secondary" (click)="retry.emit()">Try again</button>
    </div>
  `
})
export class ErrorStateComponent {
  readonly title = input('This view could not be loaded');
  readonly message = input('The server did not respond as expected.');
  readonly traceId = input<string | null | undefined>(null);
  readonly retry = output<void>();
}
