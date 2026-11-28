import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Toast, ToastService } from '../../../core/services/toast.service';

/** Toasts rise from the bottom edge and leave the same way; errors are announced assertively. */
@Component({
  selector: 'app-toast-container',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 sm:left-auto sm:w-96">
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="dp-rise pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-gray-200 bg-white p-3.5 pr-2 shadow-lg dark:border-gray-700 dark:bg-gray-800"
          [attr.role]="toast.type === 'error' ? 'alert' : 'status'"
          [attr.aria-live]="toast.type === 'error' ? 'assertive' : 'polite'"
        >
          <span class="mt-1.5 signal-dot" [class]="dot(toast)" aria-hidden="true"></span>
          <div class="min-w-0 flex-1 text-sm">
            @if (toast.title) {
              <p class="font-medium text-gray-900 dark:text-white">{{ toast.title }}</p>
            }
            <p class="break-words text-gray-600 dark:text-gray-300">{{ toast.message }}</p>
          </div>
          <button type="button" (click)="toastService.dismiss(toast.id)" class="icon-btn h-8 w-8 shrink-0" aria-label="Dismiss notification">
            <svg class="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>
          </button>
        </div>
      }
    </div>
  `
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);

  dot(toast: Toast): string {
    switch (toast.type) {
      case 'success': return 'bg-green-500';
      case 'error': return 'bg-red-500';
      case 'warning': return 'bg-amber-500';
      default: return 'bg-primary-500';
    }
  }
}
