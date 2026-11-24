import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { MonitorService } from '../../../core/services/monitor.service';
import { ToastService } from '../../../core/services/toast.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { MonitorStatus, MonitorSummary } from '../../../core/models/monitor.model';
import { MonitorStatusChangedPayload, MetricUpdatedPayload } from '../../../core/models/realtime.model';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';

@Component({
  selector: 'app-monitor-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StatusBadgeComponent, ModalComponent],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Monitors</h1>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            Manage your monitored external endpoints and their verification parameters
          </p>
        </div>
        <a
          routerLink="/monitors/new"
          class="inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800 shadow-sm transition-colors"
        >
          <svg class="w-4 h-4 me-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
          </svg>
          New Monitor
        </a>
      </div>

      <!-- Controls & Filters -->
      <div class="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
        <div class="relative w-full sm:w-80">
          <div class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-gray-400">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
            </svg>
          </div>
          <input
            type="text"
            [(ngModel)]="searchQuery"
            (ngModelChange)="onSearchChange()"
            placeholder="Search by name or URL..."
            class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full ps-10 p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
          />
        </div>

        <div class="flex items-center gap-3 w-full sm:w-auto">
          <label class="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Filter Status:</label>
          <select
            [(ngModel)]="selectedStatus"
            (ngModelChange)="loadMonitors()"
            class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            <option value="">All Statuses</option>
            <option value="UP">UP</option>
            <option value="DEGRADED">DEGRADED</option>
            <option value="DOWN">DOWN</option>
            <option value="UNKNOWN">UNKNOWN</option>
          </select>
        </div>
      </div>

      <!-- Content Area -->
      @if (loading()) {
        <div class="p-12 text-center text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
          <div class="inline-block animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full mb-3"></div>
          <div>Loading monitors...</div>
        </div>
      } @else if (monitors().length === 0) {
        <div class="p-12 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <div class="w-16 h-16 mx-auto mb-4 text-gray-400 dark:text-gray-500">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
            </svg>
          </div>
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-1">No monitors found</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mb-6">
            @if (searchQuery || selectedStatus) {
              No monitors match the specified filters. Try clearing your search parameters.
            } @else {
              You haven't configured any API endpoints or services for monitoring yet.
            }
          </p>
          @if (!searchQuery && !selectedStatus) {
            <a
              routerLink="/monitors/new"
              class="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800"
            >
              Add First Monitor
            </a>
          }
        </div>
      } @else {
        <!-- Monitors Table -->
        <div class="overflow-x-auto bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <table class="w-full text-sm text-left text-gray-500 dark:text-gray-400">
            <thead class="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700/50 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th scope="col" class="px-6 py-3.5">Monitor</th>
                <th scope="col" class="px-6 py-3.5">Status</th>
                <th scope="col" class="px-6 py-3.5">Interval</th>
                <th scope="col" class="px-6 py-3.5">Last Latency</th>
                <th scope="col" class="px-6 py-3.5">Last Check</th>
                <th scope="col" class="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
              @for (m of monitors(); track m.id) {
                <tr class="hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                  <td class="px-6 py-4">
                    <a [routerLink]="['/monitors', m.id]" class="font-semibold text-gray-900 dark:text-white hover:text-primary-600 dark:hover:text-primary-400 block">
                      {{ m.name }}
                    </a>
                    <span class="text-xs text-gray-400 font-mono block truncate max-w-xs md:max-w-md">{{ m.url }}</span>
                  </td>
                  <td class="px-6 py-4">
                    <app-status-badge [status]="m.status"></app-status-badge>
                    @if (!m.enabled) {
                      <span class="ms-2 text-xs font-medium text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">Paused</span>
                    }
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-gray-700 dark:text-gray-300">
                    {{ m.intervalSeconds }}s
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap">
                    @if (m.lastLatencyMs !== null) {
                      <span [class.text-green-600]="m.lastLatencyMs < 500" [class.text-yellow-600]="m.lastLatencyMs >= 500 && m.lastLatencyMs < 2000" [class.text-red-600]="m.lastLatencyMs >= 2000" class="font-mono font-medium">
                        {{ m.lastLatencyMs }} ms
                      </span>
                    } @else {
                      <span class="text-gray-400">—</span>
                    }
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                    {{ m.lastCheckedAt ? (m.lastCheckedAt | date:'medium') : 'Never' }}
                  </td>
                  <td class="px-6 py-4 text-right whitespace-nowrap space-x-2">
                    <button
                      (click)="togglePause(m)"
                      type="button"
                      [title]="m.enabled ? 'Pause monitoring' : 'Resume monitoring'"
                      class="p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      @if (m.enabled) {
                        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"/></svg>
                      } @else {
                        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"/></svg>
                      }
                    </button>
                    <a
                      [routerLink]="['/monitors', m.id, 'edit']"
                      title="Edit settings"
                      class="inline-block p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                    </a>
                    <button
                      (click)="confirmDelete(m)"
                      type="button"
                      title="Delete monitor"
                      class="p-1.5 text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 rounded-lg hover:bg-red-50 dark:hover:bg-gray-700"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <!-- Delete Confirmation Modal -->
      <app-modal
        [isOpen]="isDeleteModalOpen()"
        title="Delete Monitor"
        (closeModal)="isDeleteModalOpen.set(false)"
      >
        <div class="space-y-4">
          <p class="text-sm text-gray-600 dark:text-gray-300">
            Are you sure you want to delete the monitor
            <strong class="text-gray-900 dark:text-white">"{{ monitorToDelete()?.name }}"</strong>?
            This will stop all verification checks.
          </p>
          <div class="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              (click)="isDeleteModalOpen.set(false)"
              type="button"
              class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600"
            >
              Cancel
            </button>
            <button
              (click)="executeDelete()"
              type="button"
              class="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 focus:ring-4 focus:ring-red-300 dark:focus:ring-red-900"
            >
              Delete Monitor
            </button>
          </div>
        </div>
      </app-modal>
    </div>
  `
})
export class MonitorListComponent implements OnInit, OnDestroy {
  private monitorService = inject(MonitorService);
  private toastService = inject(ToastService);
  readonly realtimeService = inject(RealtimeService);

  readonly monitors = signal<MonitorSummary[]>([]);
  readonly loading = signal<boolean>(true);
  readonly isDeleteModalOpen = signal<boolean>(false);
  readonly monitorToDelete = signal<MonitorSummary | null>(null);

  searchQuery = '';
  selectedStatus: '' | MonitorStatus = '';
  private subs = new Subscription();
  private softRefreshTimer: any = null;

  ngOnInit(): void {
    this.loadMonitors();
    this.initRealtimeSubscriptions();
    this.startSoftRefreshTimer();
  }

  private initRealtimeSubscriptions(): void {
    this.subs.add(
      this.realtimeService.resync$.subscribe(() => {
        this.loadMonitors();
      })
    );

    this.subs.add(
      this.realtimeService.monitors$.subscribe(event => {
        if (event.type === 'MONITOR_STATUS_CHANGED') {
          const payload = event.payload as MonitorStatusChangedPayload;
          this.monitors.update(list =>
            list.map(m =>
              m.id === payload.monitorId
                ? {
                    ...m,
                    status: payload.status,
                    lastLatencyMs: payload.latencyMs,
                    lastHttpStatus: payload.httpStatus,
                    lastCheckedAt: payload.changedAt
                  }
                : m
            )
          );
        } else if (event.type === 'METRIC_UPDATED') {
          const payload = event.payload as MetricUpdatedPayload;
          this.monitors.update(list =>
            list.map(m =>
              m.id === payload.monitorId
                ? {
                    ...m,
                    lastLatencyMs: payload.latencyMs,
                    lastHttpStatus: payload.httpStatus,
                    lastCheckedAt: payload.checkedAt
                  }
                : m
            )
          );
        }
      })
    );
  }

  private startSoftRefreshTimer(): void {
    if (typeof window !== 'undefined') {
      this.softRefreshTimer = setInterval(() => {
        if (this.realtimeService.connectionState() !== 'CONNECTED') {
          this.loadMonitors();
        }
      }, 60000);
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.softRefreshTimer) {
      clearInterval(this.softRefreshTimer);
    }
  }

  loadMonitors(): void {
    this.loading.set(true);
    this.monitorService.getMonitors({
      search: this.searchQuery ? this.searchQuery.trim() : undefined,
      status: this.selectedStatus ? this.selectedStatus : undefined
    }).subscribe({
      next: res => {
        this.monitors.set(res.content);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  onSearchChange(): void {
    this.loadMonitors();
  }

  togglePause(m: MonitorSummary): void {
    const action$ = m.enabled
      ? this.monitorService.pauseMonitor(m.id)
      : this.monitorService.resumeMonitor(m.id);

    action$.subscribe({
      next: updated => {
        this.toastService.success(
          `Monitor "${updated.name}" is now ${updated.enabled ? 'active' : 'paused'}`
        );
        this.loadMonitors();
      }
    });
  }

  confirmDelete(m: MonitorSummary): void {
    this.monitorToDelete.set(m);
    this.isDeleteModalOpen.set(true);
  }

  executeDelete(): void {
    const target = this.monitorToDelete();
    if (!target) return;

    this.monitorService.deleteMonitor(target.id).subscribe({
      next: () => {
        this.toastService.success(`Monitor "${target.name}" was deleted`);
        this.isDeleteModalOpen.set(false);
        this.monitorToDelete.set(null);
        this.loadMonitors();
      }
    });
  }
}
