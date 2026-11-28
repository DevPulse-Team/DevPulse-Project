import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AlertService } from '../../core/services/alert.service';
import { Alert, AlertStatus } from '../../core/models/alert.model';
import { ToastService } from '../../core/services/toast.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { AlertUpdatedPayload } from '../../core/models/realtime.model';
import { LifecycleBadgeComponent, SeverityBadgeComponent } from '../../shared/components/badges/badges.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { ErrorStateComponent } from '../../shared/components/state/error-state.component';
import { formatAgo } from '../../shared/utils/format';

type Tab = 'active' | 'history';
const PAGE_SIZE = 20;

const RULE_NAMES: Record<string, string> = {
  CONSECUTIVE_FAILURES: 'Consecutive failures',
  HIGH_LATENCY_P95: 'Slow responses (P95)',
  HIGH_ERROR_RATE: 'Error rate'
};

@Component({
  selector: 'app-alerts',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, LifecycleBadgeComponent, SeverityBadgeComponent, PaginationComponent, ErrorStateComponent],
  template: `
    <header class="page-header">
      <div>
        <h1 class="page-title">Alerts</h1>
        <p class="page-lede">An alert opens when a monitor breaks one of its rules. Acknowledge it to show you're on it; resolve it when it's handled.</p>
      </div>
    </header>

    <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="tabs flex-1" role="tablist" aria-label="Alert views">
        <button type="button" role="tab" class="tab" [class.tab-active]="tab() === 'active'" [attr.aria-selected]="tab() === 'active'" (click)="setTab('active')">Active</button>
        <button type="button" role="tab" class="tab" [class.tab-active]="tab() === 'history'" [attr.aria-selected]="tab() === 'history'" (click)="setTab('history')">Resolved</button>
      </div>
      <div class="flex items-center gap-2">
        <label for="severity-filter" class="text-sm text-gray-500 dark:text-gray-400">Severity</label>
        <select id="severity-filter" class="input h-9 w-auto" [value]="severity()" (change)="setSeverity($any($event.target).value)">
          <option value="">Any</option>
          <option value="CRITICAL">Critical</option>
          <option value="WARNING">Warning</option>
        </select>
      </div>
    </div>

    <section class="panel overflow-hidden" role="tabpanel">
      @if (error(); as err) {
        <div class="p-5"><app-error-state [traceId]="err.traceId" (retry)="load()"></app-error-state></div>
      } @else if (alerts() === null) {
        <div class="space-y-4 p-5">@for (i of [1,2,3]; track i) { <div class="skeleton h-5 w-full"></div> }</div>
      } @else if (alerts()!.length === 0) {
        <div class="px-5 py-12 text-center">
          <p class="font-medium text-gray-900 dark:text-white">{{ tab() === 'active' ? 'No open alerts' : 'No resolved alerts yet' }}</p>
          <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {{ tab() === 'active' ? 'Every monitor is within its alert rules.' : 'Alerts appear here once they are resolved, automatically or by hand.' }}
          </p>
        </div>
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Alert</th>
                <th scope="col">Severity</th>
                <th scope="col">State</th>
                <th scope="col" class="text-right">Fired</th>
                <th scope="col" class="text-right">Last fired</th>
                @if (tab() === 'active') { <th scope="col" class="text-right"><span class="sr-only">Actions</span></th> }
              </tr>
            </thead>
            <tbody>
              @for (a of alerts(); track a.id) {
                <tr [class.live-flash]="flashId() === a.id">
                  <td class="max-w-[26rem]">
                    <p class="truncate font-medium text-gray-900 dark:text-white" [title]="a.message || a.title">{{ a.title }}</p>
                    <p class="truncate text-xs text-gray-500 dark:text-gray-400">
                      <a [routerLink]="['/monitors', a.monitorId]" class="hover:text-primary-700 hover:underline dark:hover:text-primary-300">{{ a.monitorName }}</a>, {{ ruleName(a.ruleType) }}@if (a.incidentId) {, <a [routerLink]="['/incidents', a.incidentId]" class="hover:text-primary-700 hover:underline dark:hover:text-primary-300">incident</a>}
                    </p>
                  </td>
                  <td class="whitespace-nowrap"><app-severity-badge [severity]="a.severity"></app-severity-badge></td>
                  <td class="whitespace-nowrap"><app-lifecycle-badge [status]="a.status"></app-lifecycle-badge></td>
                  <td class="text-right">{{ a.occurrences }}×</td>
                  <td class="whitespace-nowrap text-right text-gray-500 dark:text-gray-400">
                    <time [attr.datetime]="a.lastTriggeredAt" [title]="a.lastTriggeredAt | date: 'medium'">{{ formatAgo(a.lastTriggeredAt) }}</time>
                  </td>
                  @if (tab() === 'active') {
                    <td class="whitespace-nowrap text-right">
                      <div class="inline-flex gap-1.5">
                        @if (a.status === 'OPEN') {
                          <button type="button" class="btn btn-secondary btn-sm" [disabled]="pendingId() === a.id" (click)="acknowledge(a)">Acknowledge</button>
                        }
                        <button type="button" class="btn btn-secondary btn-sm" [disabled]="pendingId() === a.id" (click)="resolve(a)">Resolve</button>
                      </div>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [page]="page()" [size]="pageSize" [total]="total()" (pageChange)="goTo($event)"></app-pagination>
      }
    </section>
  `
})
export class AlertsComponent implements OnInit, OnDestroy {
  private readonly alertService = inject(AlertService);
  private readonly toast = inject(ToastService);
  private readonly realtimeService = inject(RealtimeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly formatAgo = formatAgo;
  readonly pageSize = PAGE_SIZE;

  readonly tab = signal<Tab>('active');
  readonly severity = signal('');
  readonly alerts = signal<Alert[] | null>(null);
  readonly error = signal<{ traceId?: string } | null>(null);
  readonly page = signal(0);
  readonly total = signal(0);
  readonly pendingId = signal<string | null>(null);
  readonly flashId = signal<string | null>(null);

  private softRefreshTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.load();
    this.realtimeService.resync$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
    this.realtimeService.alerts$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      if (event.type === 'ALERT_CREATED') {
        if (this.tab() === 'active') this.load();
        return;
      }
      const p = event.payload as AlertUpdatedPayload;
      const leavesView = (p.status === 'RESOLVED') === (this.tab() === 'active');
      if (leavesView) {
        this.load();
      } else {
        this.alerts.update(list => (list ?? []).map(a => (a.id === p.alertId
          ? { ...a, status: p.status as AlertStatus, acknowledgedAt: p.acknowledgedAt, resolvedAt: p.resolvedAt }
          : a)));
        this.flashId.set(p.alertId);
      }
    });
    this.softRefreshTimer = setInterval(() => {
      if (this.realtimeService.connectionState() !== 'CONNECTED') this.load();
    }, 60000);
  }

  ngOnDestroy(): void {
    if (this.softRefreshTimer) clearInterval(this.softRefreshTimer);
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
    this.page.set(0);
    this.alerts.set(null);
    this.load();
  }

  setSeverity(value: string): void {
    this.severity.set(value);
    this.page.set(0);
    this.load();
  }

  goTo(page: number): void {
    this.page.set(page);
    this.load();
  }

  load(): void {
    this.error.set(null);
    this.alertService.listAlerts({
      status: this.tab() === 'active' ? ['OPEN', 'ACKNOWLEDGED'] : ['RESOLVED'],
      severity: this.severity() || undefined,
      page: this.page(),
      size: PAGE_SIZE
    }).subscribe({
      next: res => {
        this.alerts.set(res.content);
        this.total.set(res.totalElements);
      },
      error: (err: HttpErrorResponse) => this.error.set({ traceId: err.error?.traceId })
    });
  }

  acknowledge(alert: Alert): void {
    this.pendingId.set(alert.id);
    this.alertService.acknowledgeAlert(alert.id).subscribe({
      next: () => {
        this.pendingId.set(null);
        this.toast.success('Alert acknowledged');
        this.load();
      },
      error: () => this.pendingId.set(null)
    });
  }

  resolve(alert: Alert): void {
    this.pendingId.set(alert.id);
    this.alertService.resolveAlert(alert.id).subscribe({
      next: () => {
        this.pendingId.set(null);
        this.toast.success('Alert resolved');
        this.load();
      },
      error: () => this.pendingId.set(null)
    });
  }

  ruleName(ruleType: string): string {
    return RULE_NAMES[ruleType] ?? ruleType;
  }
}
