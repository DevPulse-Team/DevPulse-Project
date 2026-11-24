import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MonitorService } from '../../../core/services/monitor.service';
import { ToastService } from '../../../core/services/toast.service';
import { Monitor } from '../../../core/models/monitor.model';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';

type DetailsTab = 'overview' | 'history' | 'alert-rules' | 'incidents';

@Component({
  selector: 'app-monitor-details',
  standalone: true,
  imports: [CommonModule, RouterLink, StatusBadgeComponent, ModalComponent],
  template: `
    @if (loading()) {
      <div class="p-12 text-center text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
        <div class="inline-block animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full mb-3"></div>
        <div>Loading monitor details...</div>
      </div>
    } @else if (monitor(); as m) {
      <div class="space-y-6">
        <!-- Top breadcrumb & Actions -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div class="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 mb-1">
              <a routerLink="/monitors" class="hover:text-primary-600 dark:hover:text-primary-400">Monitors</a>
              <span>/</span>
              <span class="text-gray-900 dark:text-white font-medium">{{ m.name }}</span>
            </div>
            <div class="flex items-center gap-3">
              <h1 class="text-2xl font-bold text-gray-900 dark:text-white">{{ m.name }}</h1>
              <app-status-badge [status]="m.status"></app-status-badge>
              @if (!m.enabled) {
                <span class="text-xs font-medium text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">Paused</span>
              }
            </div>
            <a [href]="m.url" target="_blank" rel="noopener noreferrer" class="text-sm font-mono text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1 mt-1">
              {{ m.url }}
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
            </a>
          </div>

          <div class="flex items-center gap-2">
            <button
              (click)="togglePause()"
              type="button"
              class="px-3.5 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700 transition-colors"
            >
              {{ m.enabled ? 'Pause' : 'Resume' }}
            </button>
            <a
              [routerLink]="['/monitors', m.id, 'edit']"
              class="px-3.5 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700 transition-colors"
            >
              Edit
            </a>
            <button
              (click)="isDeleteModalOpen.set(true)"
              type="button"
              class="px-3.5 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-lg hover:bg-red-50 dark:bg-gray-800 dark:text-red-400 dark:border-red-800 dark:hover:bg-gray-700 transition-colors"
            >
              Delete
            </button>
          </div>
        </div>

        <!-- Navigation Tabs -->
        <div class="border-b border-gray-200 dark:border-gray-700">
          <ul class="flex flex-wrap -mb-px text-sm font-medium text-center text-gray-500 dark:text-gray-400">
            <li class="me-2">
              <button
                (click)="activeTab.set('overview')"
                [class.text-primary-600]="activeTab() === 'overview'"
                [class.border-primary-600]="activeTab() === 'overview'"
                [class.dark:text-primary-500]="activeTab() === 'overview'"
                [class.dark:border-primary-500]="activeTab() === 'overview'"
                class="inline-block p-4 border-b-2 border-transparent rounded-t-lg hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300"
              >
                Overview
              </button>
            </li>
            <li class="me-2">
              <button
                (click)="activeTab.set('history')"
                [class.text-primary-600]="activeTab() === 'history'"
                [class.border-primary-600]="activeTab() === 'history'"
                [class.dark:text-primary-500]="activeTab() === 'history'"
                [class.dark:border-primary-500]="activeTab() === 'history'"
                class="inline-block p-4 border-b-2 border-transparent rounded-t-lg hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300"
              >
                History
              </button>
            </li>
            <li class="me-2">
              <button
                (click)="activeTab.set('alert-rules')"
                [class.text-primary-600]="activeTab() === 'alert-rules'"
                [class.border-primary-600]="activeTab() === 'alert-rules'"
                [class.dark:text-primary-500]="activeTab() === 'alert-rules'"
                [class.dark:border-primary-500]="activeTab() === 'alert-rules'"
                class="inline-block p-4 border-b-2 border-transparent rounded-t-lg hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300"
              >
                Alert Rules
              </button>
            </li>
            <li class="me-2">
              <button
                (click)="activeTab.set('incidents')"
                [class.text-primary-600]="activeTab() === 'incidents'"
                [class.border-primary-600]="activeTab() === 'incidents'"
                [class.dark:text-primary-500]="activeTab() === 'incidents'"
                [class.dark:border-primary-500]="activeTab() === 'incidents'"
                class="inline-block p-4 border-b-2 border-transparent rounded-t-lg hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300"
              >
                Incidents
              </button>
            </li>
          </ul>
        </div>

        <!-- Tab Content -->
        @switch (activeTab()) {
          @case ('overview') {
            <!-- KPI Grid -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                <span class="text-xs text-gray-500 dark:text-gray-400 uppercase font-medium">Last Latency</span>
                <div class="text-2xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                  {{ m.lastLatencyMs !== null ? m.lastLatencyMs + ' ms' : '—' }}
                </div>
              </div>

              <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                <span class="text-xs text-gray-500 dark:text-gray-400 uppercase font-medium">Last HTTP Code</span>
                <div class="text-2xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                  {{ m.lastHttpStatus !== null ? m.lastHttpStatus : '—' }}
                </div>
              </div>

              <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                <span class="text-xs text-gray-500 dark:text-gray-400 uppercase font-medium">Check Interval</span>
                <div class="text-2xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                  {{ m.intervalSeconds }} s
                </div>
              </div>

              <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                <span class="text-xs text-gray-500 dark:text-gray-400 uppercase font-medium">Timeout</span>
                <div class="text-2xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                  {{ m.timeoutMs }} ms
                </div>
              </div>
            </div>

            <!-- Configuration Summary Card -->
            <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 shadow-sm">
              <h3 class="text-base font-semibold text-gray-900 dark:text-white mb-4">Verification Configuration</h3>
              <dl class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <div class="flex justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                  <dt class="text-gray-500 dark:text-gray-400">HTTP Method</dt>
                  <dd class="font-medium text-gray-900 dark:text-white">{{ m.httpMethod }}</dd>
                </div>
                <div class="flex justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                  <dt class="text-gray-500 dark:text-gray-400">Expected Status Codes</dt>
                  <dd class="font-medium font-mono text-gray-900 dark:text-white">{{ m.expectedStatusCodes }}</dd>
                </div>
                <div class="flex justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                  <dt class="text-gray-500 dark:text-gray-400">Follow Redirects</dt>
                  <dd class="font-medium text-gray-900 dark:text-white">{{ m.followRedirects ? 'Yes (up to 5 hops)' : 'No' }}</dd>
                </div>
                <div class="flex justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                  <dt class="text-gray-500 dark:text-gray-400">Failure Threshold</dt>
                  <dd class="font-medium text-gray-900 dark:text-white">{{ m.failureThreshold }} consecutive</dd>
                </div>
                <div class="flex justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                  <dt class="text-gray-500 dark:text-gray-400">Latency Threshold (Degraded)</dt>
                  <dd class="font-medium font-mono text-gray-900 dark:text-white">{{ m.latencyThresholdMs }} ms</dd>
                </div>
                <div class="flex justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                  <dt class="text-gray-500 dark:text-gray-400">Expected Keyword</dt>
                  <dd class="font-medium text-gray-900 dark:text-white">{{ m.expectedKeyword || 'None' }}</dd>
                </div>
              </dl>
            </div>
          }

          @case ('history') {
            <div class="p-12 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
              <div class="w-12 h-12 mx-auto mb-3 text-gray-400">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              </div>
              <h3 class="text-base font-semibold text-gray-900 dark:text-white">Check History</h3>
              <p class="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto mt-1">
                Individual check results and latency graphs will be recorded once the automatic verification engine (Phase 4) runs.
              </p>
            </div>
          }

          @case ('alert-rules') {
            <div class="p-12 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
              <div class="w-12 h-12 mx-auto mb-3 text-gray-400">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
              </div>
              <h3 class="text-base font-semibold text-gray-900 dark:text-white">Alert Rules</h3>
              <p class="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto mt-1">
                Configurable alerting thresholds and cooldown rules will be available in Phase 7.
              </p>
            </div>
          }

          @case ('incidents') {
            <div class="p-12 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
              <div class="w-12 h-12 mx-auto mb-3 text-gray-400">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
              </div>
              <h3 class="text-base font-semibold text-gray-900 dark:text-white">Incidents</h3>
              <p class="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto mt-1">
                Incident state machine, timeline events and automated root-cause recommendations will be available in Phase 7.
              </p>
            </div>
          }
        }

        <!-- Delete Modal -->
        <app-modal
          [isOpen]="isDeleteModalOpen()"
          title="Delete Monitor"
          (closeModal)="isDeleteModalOpen.set(false)"
        >
          <div class="space-y-4">
            <p class="text-sm text-gray-600 dark:text-gray-300">
              Are you sure you want to delete
              <strong class="text-gray-900 dark:text-white">"{{ m.name }}"</strong>?
            </p>
            <div class="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
              <button
                (click)="isDeleteModalOpen.set(false)"
                type="button"
                class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600"
              >
                Cancel
              </button>
              <button
                (click)="executeDelete()"
                type="button"
                class="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                Delete Monitor
              </button>
            </div>
          </div>
        </app-modal>
      </div>
    }
  `
})
export class MonitorDetailsComponent implements OnInit {
  private monitorService = inject(MonitorService);
  private toastService = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly monitor = signal<Monitor | null>(null);
  readonly loading = signal<boolean>(true);
  readonly activeTab = signal<DetailsTab>('overview');
  readonly isDeleteModalOpen = signal<boolean>(false);

  private monitorId!: string;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/monitors']);
      return;
    }
    this.monitorId = id;
    this.loadMonitor();
  }

  loadMonitor(): void {
    this.loading.set(true);
    this.monitorService.getMonitor(this.monitorId).subscribe({
      next: m => {
        this.monitor.set(m);
        this.loading.set(false);
      },
      error: () => {
        this.toastService.error('Monitor not found');
        this.router.navigate(['/monitors']);
      }
    });
  }

  togglePause(): void {
    const m = this.monitor();
    if (!m) return;

    const action$ = m.enabled
      ? this.monitorService.pauseMonitor(m.id)
      : this.monitorService.resumeMonitor(m.id);

    action$.subscribe({
      next: updated => {
        this.monitor.set(updated);
        this.toastService.success(`Monitor "${updated.name}" is now ${updated.enabled ? 'active' : 'paused'}`);
      }
    });
  }

  executeDelete(): void {
    const m = this.monitor();
    if (!m) return;

    this.monitorService.deleteMonitor(m.id).subscribe({
      next: () => {
        this.toastService.success(`Monitor "${m.name}" was deleted`);
        this.router.navigate(['/monitors']);
      }
    });
  }
}
