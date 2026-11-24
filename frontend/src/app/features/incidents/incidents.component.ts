import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-incidents',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Incidents</h1>
          <p class="text-sm text-gray-500 dark:text-gray-400">Structured incident lifecycles and root causes</p>
        </div>
      </div>

      <div class="p-8 text-center bg-white rounded-lg border border-gray-200 dark:bg-gray-800 dark:border-gray-700 shadow-sm">
        <h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-1">No open incidents</h3>
        <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
          All systems operational.
        </p>
      </div>
    </div>
  `
})
export class IncidentsComponent {}
