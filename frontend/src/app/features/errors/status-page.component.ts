import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** 403 and 404 destinations: say what happened and offer a way back. */
@Component({
  selector: 'app-status-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="flex min-h-[60vh] flex-col items-start justify-center gap-4 px-6 sm:mx-auto sm:max-w-xl">
      <p class="tabular text-sm font-medium text-gray-500 dark:text-gray-400">Error {{ code() }}</p>
      <h1 class="text-3xl font-semibold text-gray-900 dark:text-white">
        {{ code() === 403 ? 'You don’t have access to this page' : 'This page doesn’t exist' }}
      </h1>
      <p class="text-gray-600 dark:text-gray-300">
        {{ code() === 403
          ? 'It is limited to administrators. Ask an administrator if you need it.'
          : 'The link may be out of date, or the monitor, alert or incident it pointed to was removed.' }}
      </p>
      <a routerLink="/dashboard" class="btn btn-primary">Go to the dashboard</a>
    </div>
  `
})
export class StatusPageComponent {
  readonly code = input<403 | 404>(404);
}
