import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AlertService } from '../../core/services/alert.service';
import { Alert } from '../../core/models/alert.model';
import { ToastService } from '../../core/services/toast.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { AlertUpdatedPayload } from '../../core/models/realtime.model';

@Component({
  selector: 'app-alerts',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Alerts</h1>
          <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Real-time breach alerts triggered by monitor checks and verification rules.
          </p>
        </div>
      </div>

      <!-- Tabs and Filter Toolbar -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-700 pb-3">
        <!-- Tabs: Active vs History -->
        <div class="flex space-x-2">
          <button
            type="button"
            (click)="setTab('active')"
            [class.border-primary-600]="activeTab() === 'active'"
            [class.text-primary-600]="activeTab() === 'active'"
            [class.dark:text-primary-500]="activeTab() === 'active'"
            [class.dark:border-primary-500]="activeTab() === 'active'"
            class="py-2 px-4 text-sm font-medium border-b-2 border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"
          >
            Active Alerts
          </button>
          <button
            type="button"
            (click)="setTab('history')"
            [class.border-primary-600]="activeTab() === 'history'"
            [class.text-primary-600]="activeTab() === 'history'"
            [class.dark:text-primary-500]="activeTab() === 'history'"
            [class.dark:border-primary-500]="activeTab() === 'history'"
            class="py-2 px-4 text-sm font-medium border-b-2 border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"
          >
            Alert History
          </button>
        </div>

        <!-- Severity Filter -->
        <div class="flex items-center gap-2">
          <label for="severity-filter" class="text-xs font-medium text-gray-500 dark:text-gray-400">Severity:</label>
          <select
            id="severity-filter"
            (change)="onSeverityChange($event)"
            class="bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded-lg focus:ring-primary-500 focus:border-primary-500 p-2 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="WARNING">Warning</option>
          </select>
        </div>
      </div>

      <!-- Alerts Table -->
      <div class="bg-white dark:bg-gray-800 relative shadow-sm border border-gray-200 dark:border-gray-700 sm:rounded-lg overflow-hidden">
        @if (isLoading()) {
          <div class="p-8 text-center text-gray-500 dark:text-gray-400">
            <div class="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
            <p class="text-sm">Loading alerts...</p>
          </div>
        } @else if (alerts().length === 0) {
          <div class="p-12 text-center">
            <svg class="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 class="text-base font-semibold text-gray-900 dark:text-white">
              {{ activeTab() === 'active' ? 'No active alerts' : 'No alerts in history' }}
            </h3>
            <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {{ activeTab() === 'active' ? 'All monitored targets are operating normally within configured thresholds.' : 'No resolved alerts found for this filter.' }}
            </p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left text-gray-500 dark:text-gray-400">
              <thead class="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                <tr>
                  <th scope="col" class="px-6 py-3">Monitor</th>
                  <th scope="col" class="px-6 py-3">Severity</th>
                  <th scope="col" class="px-6 py-3">Rule Type</th>
                  <th scope="col" class="px-6 py-3">Status</th>
                  <th scope="col" class="px-6 py-3">Occurrences</th>
                  <th scope="col" class="px-6 py-3">Last Triggered</th>
                  <th scope="col" class="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
                @for (alert of alerts(); track alert.id) {
                  <tr class="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                    <td class="px-6 py-4 font-medium text-gray-900 dark:text-white">
                      <a [routerLink]="['/monitors', alert.monitorId]" class="hover:underline text-primary-600 dark:text-primary-400 font-semibold">
                        {{ alert.monitorName }}
                      </a>
                      <div class="text-xs text-gray-500 dark:text-gray-400 truncate max-w-xs mt-0.5" [title]="alert.message">
                        {{ alert.message || alert.title }}
                      </div>
                    </td>
                    <td class="px-6 py-4">
                      @if (alert.severity === 'CRITICAL') {
                        <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400">
                          CRITICAL
                        </span>
                      } @else {
                        <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-400">
                          WARNING
                        </span>
                      }
                    </td>
                    <td class="px-6 py-4 font-mono text-xs">
                      {{ formatRuleType(alert.ruleType) }}
                    </td>
                    <td class="px-6 py-4">
                      @switch (alert.status) {
                        @case ('OPEN') {
                          <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border border-red-500 text-red-600 dark:text-red-400">
                            OPEN
                          </span>
                        }
                        @case ('ACKNOWLEDGED') {
                          <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400">
                            ACKNOWLEDGED
                          </span>
                        }
                        @case ('RESOLVED') {
                          <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400">
                            RESOLVED
                          </span>
                        }
                      }
                    </td>
                    <td class="px-6 py-4 font-medium">
                      {{ alert.occurrences }}x
                    </td>
                    <td class="px-6 py-4 text-xs text-gray-500 dark:text-gray-400">
                      {{ alert.lastTriggeredAt | date:'medium' }}
                    </td>
                    <td class="px-6 py-4 text-right space-x-2">
                      @if (alert.status === 'OPEN') {
                        <button
                          type="button"
                          (click)="acknowledge(alert)"
                          class="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200 dark:bg-gray-700 dark:text-blue-400 dark:border-gray-600 dark:hover:bg-gray-600"
                        >
                          Acknowledge
                        </button>
                      }
                      @if (alert.status !== 'RESOLVED') {
                        <button
                          type="button"
                          (click)="resolve(alert)"
                          class="px-2.5 py-1 text-xs font-medium text-green-700 bg-green-50 hover:bg-green-100 rounded border border-green-200 dark:bg-gray-700 dark:text-green-400 dark:border-gray-600 dark:hover:bg-gray-600"
                        >
                          Resolve
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>
  `
})
export class AlertsComponent implements OnInit, OnDestroy {
  private readonly alertService = inject(AlertService);
  private readonly toast = inject(ToastService);
  readonly realtimeService = inject(RealtimeService);

  readonly activeTab = signal<'active' | 'history'>('active');
  readonly selectedSeverity = signal<string>('');
  readonly alerts = signal<Alert[]>([]);
  readonly isLoading = signal<boolean>(false);
  private subs = new Subscription();
  private softRefreshTimer: any = null;

  ngOnInit(): void {
    this.loadAlerts();
    this.initRealtimeSubscriptions();
    this.startSoftRefreshTimer();
  }

  private initRealtimeSubscriptions(): void {
    this.subs.add(
      this.realtimeService.resync$.subscribe(() => {
        this.loadAlerts();
      })
    );

    this.subs.add(
      this.realtimeService.alerts$.subscribe(event => {
        if (event.type === 'ALERT_CREATED') {
          if (this.activeTab() === 'active') {
            this.loadAlerts();
          }
        } else if (event.type === 'ALERT_UPDATED') {
          const payload = event.payload as AlertUpdatedPayload;
          if (payload.status === 'RESOLVED' && this.activeTab() === 'active') {
            this.alerts.update(list => list.filter(a => a.id !== payload.alertId));
          } else {
            this.alerts.update(list =>
              list.map(a =>
                a.id === payload.alertId
                  ? {
                      ...a,
                      status: payload.status as any,
                      acknowledgedAt: payload.acknowledgedAt,
                      resolvedAt: payload.resolvedAt,
                      resolutionType: payload.resolutionType as any
                    }
                  : a
              )
            );
          }
        }
      })
    );
  }

  private startSoftRefreshTimer(): void {
    if (typeof window !== 'undefined') {
      this.softRefreshTimer = setInterval(() => {
        if (this.realtimeService.connectionState() !== 'CONNECTED') {
          this.loadAlerts();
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

  setTab(tab: 'active' | 'history'): void {
    this.activeTab.set(tab);
    this.loadAlerts();
  }

  onSeverityChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedSeverity.set(value);
    this.loadAlerts();
  }

  loadAlerts(): void {
    this.isLoading.set(true);
    const statuses = this.activeTab() === 'active' ? ['OPEN', 'ACKNOWLEDGED'] : ['RESOLVED'];

    this.alertService.listAlerts({
      status: statuses,
      severity: this.selectedSeverity() || undefined,
      size: 50
    }).subscribe({
      next: res => {
        this.alerts.set(res.content);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load alerts');
      }
    });
  }

  acknowledge(alert: Alert): void {
    this.alertService.acknowledgeAlert(alert.id).subscribe({
      next: () => {
        this.toast.success('Alert acknowledged');
        this.loadAlerts();
      },
      error: () => this.toast.error('Failed to acknowledge alert')
    });
  }

  resolve(alert: Alert): void {
    this.alertService.resolveAlert(alert.id).subscribe({
      next: () => {
        this.toast.success('Alert resolved');
        this.loadAlerts();
      },
      error: () => this.toast.error('Failed to resolve alert')
    });
  }

  formatRuleType(ruleType: string): string {
    switch (ruleType) {
      case 'CONSECUTIVE_FAILURES': return 'Consecutive Failures';
      case 'HIGH_LATENCY_P95': return 'High Latency (P95)';
      case 'HIGH_ERROR_RATE': return 'High Error Rate';
      default: return ruleType;
    }
  }
}
