import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { MonitorService } from '../../../core/services/monitor.service';
import { ToastService } from '../../../core/services/toast.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { MonitorStatus, MonitorSummary } from '../../../core/models/monitor.model';
import { MetricUpdatedPayload, MonitorStatusChangedPayload } from '../../../core/models/realtime.model';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { ErrorStateComponent } from '../../../shared/components/state/error-state.component';
import { formatAgo, formatMs, formatPct } from '../../../shared/utils/format';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-monitor-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, StatusBadgeComponent, ModalComponent, PaginationComponent, ErrorStateComponent],
  template: `
    <header class="page-header">
      <div>
        <h1 class="page-title">Monitors</h1>
        <p class="page-lede">Endpoints DevPulse requests on a schedule. Open one to see its history and alert rules.</p>
      </div>
      <a routerLink="/monitors/new" class="btn btn-primary">
        <svg class="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>
        Add monitor
      </a>
    </header>

    <section class="panel overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-gray-100 px-5 py-3.5 sm:flex-row sm:items-center dark:border-gray-700/60">
        <div class="relative sm:w-80">
          <label for="monitor-search" class="sr-only">Search by name or URL</label>
          <svg class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.3 3.3"/></svg>
          <input id="monitor-search" type="search" class="input h-9 pl-9" placeholder="Search by name or URL"
                 [ngModel]="query()" (ngModelChange)="search$.next($event)" />
        </div>
        <div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Filter by status">
          @for (s of statusFilters; track s.value) {
            <button type="button" role="radio" [attr.aria-checked]="status() === s.value" (click)="setStatus(s.value)"
                    class="h-8 rounded-full px-3 text-[0.8125rem] font-medium ring-1 ring-inset"
                    [class]="status() === s.value
                      ? 'bg-gray-900 text-white ring-gray-900 dark:bg-white dark:text-gray-900 dark:ring-white'
                      : 'text-gray-600 ring-gray-300 hover:bg-gray-100 dark:text-gray-300 dark:ring-gray-600 dark:hover:bg-gray-700'">
              {{ s.label }}
            </button>
          }
        </div>
      </div>

      @if (error(); as err) {
        <div class="p-5"><app-error-state [traceId]="err.traceId" (retry)="load()"></app-error-state></div>
      } @else if (loading() && monitors().length === 0) {
        <div class="divide-y divide-gray-100 dark:divide-gray-700/60">
          @for (i of [1,2,3,4]; track i) {
            <div class="flex items-center gap-6 px-5 py-4"><div class="skeleton h-4 w-48"></div><div class="skeleton h-5 w-16"></div><div class="skeleton ml-auto h-4 w-24"></div></div>
          }
        </div>
      } @else if (monitors().length === 0) {
        <div class="px-5 py-12 text-center">
          @if (query() || status()) {
            <p class="font-medium text-gray-900 dark:text-white">No monitor matches these filters</p>
            <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Try another search term, or show every status.</p>
            <button type="button" class="btn btn-secondary mt-4" (click)="clearFilters()">Clear filters</button>
          } @else {
            <p class="font-medium text-gray-900 dark:text-white">No monitors yet</p>
            <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Add an endpoint and the first check runs right away.</p>
            <a routerLink="/monitors/new" class="btn btn-primary mt-4">Add monitor</a>
          }
        </div>
      } @else {
        <div class="overflow-x-auto" [class.opacity-60]="loading()">
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Monitor</th>
                <th scope="col">Status</th>
                <th scope="col" class="text-right">Last response</th>
                <th scope="col" class="text-right">Uptime 24h</th>
                <th scope="col" class="hidden text-right xl:table-cell">Checked</th>
                <th scope="col" class="text-right"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (m of monitors(); track m.id) {
                <tr [class.live-flash]="flashId() === m.id">
                  <td class="max-w-[24rem]">
                    <a [routerLink]="['/monitors', m.id]" class="block truncate font-medium text-gray-900 hover:text-primary-700 dark:text-white dark:hover:text-primary-300">{{ m.name }}</a>
                    <span class="block truncate text-xs text-gray-500 dark:text-gray-400">{{ m.url }}</span>
                  </td>
                  <td>
                    @if (m.enabled) {
                      <app-status-badge [status]="m.status"></app-status-badge>
                    } @else {
                      <span class="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-500/20 dark:bg-gray-700 dark:text-gray-300">
                        <svg class="h-3 w-3" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><rect x="3" y="2.5" width="2" height="7" rx=".6"/><rect x="7" y="2.5" width="2" height="7" rx=".6"/></svg>Paused
                      </span>
                    }
                  </td>
                  <td class="text-right whitespace-nowrap">
                    {{ formatMs(m.lastLatencyMs) }}
                    @if (m.lastHttpStatus) { <span class="ml-1 text-xs text-gray-500 dark:text-gray-400">{{ m.lastHttpStatus }}</span> }
                  </td>
                  <td class="text-right">{{ formatPct(m.uptime24hPct) }}</td>
                  <td class="hidden whitespace-nowrap text-right text-gray-500 xl:table-cell dark:text-gray-400">
                    {{ formatAgo(m.lastCheckedAt) }}<span class="block text-xs">every {{ m.intervalSeconds }}s</span>
                  </td>
                  <td class="whitespace-nowrap text-right">
                    <div class="inline-flex gap-0.5">
                      <button type="button" class="icon-btn h-9 w-9" (click)="togglePause(m)" [disabled]="pendingId() === m.id"
                              [attr.aria-label]="(m.enabled ? 'Pause ' : 'Resume ') + m.name" [title]="m.enabled ? 'Pause' : 'Resume'">
                        @if (m.enabled) {
                          <svg class="h-4 w-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="4" y="3" width="2.5" height="10" rx=".8"/><rect x="9.5" y="3" width="2.5" height="10" rx=".8"/></svg>
                        } @else {
                          <svg class="h-4 w-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 3.2v9.6a.6.6 0 0 0 .9.5l7.4-4.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5Z"/></svg>
                        }
                      </button>
                      <a [routerLink]="['/monitors', m.id, 'edit']" class="icon-btn h-9 w-9" [attr.aria-label]="'Edit ' + m.name" title="Edit">
                        <svg class="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="m10.5 3 2.5 2.5L6 12.5H3.5V10L10.5 3Z"/></svg>
                      </a>
                      <button type="button" class="icon-btn h-9 w-9 hover:text-red-700! dark:hover:text-red-300!" (click)="confirmDelete(m)"
                              [attr.aria-label]="'Delete ' + m.name" title="Delete">
                        <svg class="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [page]="page()" [size]="pageSize" [total]="total()" (pageChange)="goTo($event)"></app-pagination>
      }
    </section>

    <app-modal [isOpen]="!!monitorToDelete()" title="Delete this monitor?" [showFooter]="true" (closed)="monitorToDelete.set(null)">
      <p>
        <strong class="font-medium text-gray-900 dark:text-white">{{ monitorToDelete()?.name }}</strong> stops being checked
        and disappears from your dashboards. Its past alerts and incidents stay in history.
      </p>
      <ng-container footer>
        <button type="button" class="btn btn-secondary" (click)="monitorToDelete.set(null)">Keep monitor</button>
        <button type="button" class="btn btn-danger" [disabled]="deleting()" (click)="executeDelete()">
          {{ deleting() ? 'Deleting…' : 'Delete monitor' }}
        </button>
      </ng-container>
    </app-modal>
  `
})
export class MonitorListComponent implements OnInit, OnDestroy {
  private readonly monitorService = inject(MonitorService);
  private readonly toastService = inject(ToastService);
  private readonly realtimeService = inject(RealtimeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly formatMs = formatMs;
  readonly formatPct = formatPct;
  readonly formatAgo = formatAgo;
  readonly pageSize = PAGE_SIZE;

  readonly statusFilters: { value: '' | MonitorStatus; label: string }[] = [
    { value: '', label: 'All' },
    { value: 'DOWN', label: 'Down' },
    { value: 'DEGRADED', label: 'Degraded' },
    { value: 'UP', label: 'Up' },
    { value: 'UNKNOWN', label: 'Unknown' }
  ];

  readonly monitors = signal<MonitorSummary[]>([]);
  readonly loading = signal(true);
  readonly error = signal<{ traceId?: string } | null>(null);
  readonly query = signal('');
  readonly status = signal<'' | MonitorStatus>('');
  readonly page = signal(0);
  readonly total = signal(0);
  readonly monitorToDelete = signal<MonitorSummary | null>(null);
  readonly deleting = signal(false);
  readonly pendingId = signal<string | null>(null);
  readonly flashId = signal<string | null>(null);

  readonly search$ = new Subject<string>();
  private softRefreshTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    // The navbar search navigates here with ?q=.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const q = params.get('q') ?? '';
      if (q !== this.query()) {
        this.query.set(q);
        this.page.set(0);
      }
      this.load();
    });

    this.search$.pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef)).subscribe(q => {
      this.router.navigate([], { relativeTo: this.route, queryParams: { q: q.trim() || null }, queryParamsHandling: 'merge', replaceUrl: true });
    });

    this.realtimeService.resync$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
    this.realtimeService.monitors$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      if (event.type === 'MONITOR_STATUS_CHANGED') {
        const p = event.payload as MonitorStatusChangedPayload;
        this.patch(p.monitorId, { status: p.status, lastLatencyMs: p.latencyMs, lastHttpStatus: p.httpStatus, lastCheckedAt: p.changedAt });
      } else if (event.type === 'METRIC_UPDATED') {
        const p = event.payload as MetricUpdatedPayload;
        this.patch(p.monitorId, { lastLatencyMs: p.latencyMs, lastHttpStatus: p.httpStatus, lastCheckedAt: p.checkedAt });
      }
    });

    this.softRefreshTimer = setInterval(() => {
      if (this.realtimeService.connectionState() !== 'CONNECTED') this.load();
    }, 60000);
  }

  ngOnDestroy(): void {
    if (this.softRefreshTimer) clearInterval(this.softRefreshTimer);
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.monitorService.getMonitors({
      search: this.query() || undefined,
      status: this.status() || undefined,
      page: this.page(),
      size: PAGE_SIZE
    }).subscribe({
      next: res => {
        this.monitors.set(res.content);
        this.total.set(res.totalElements);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set({ traceId: err.error?.traceId });
        this.loading.set(false);
      }
    });
  }

  setStatus(value: '' | MonitorStatus): void {
    this.status.set(value);
    this.page.set(0);
    this.load();
  }

  clearFilters(): void {
    this.status.set('');
    this.page.set(0);
    this.router.navigate([], { relativeTo: this.route, queryParams: { q: null }, queryParamsHandling: 'merge' });
  }

  goTo(page: number): void {
    this.page.set(page);
    this.load();
  }

  togglePause(m: MonitorSummary): void {
    this.pendingId.set(m.id);
    const action$ = m.enabled ? this.monitorService.pauseMonitor(m.id) : this.monitorService.resumeMonitor(m.id);
    action$.subscribe({
      next: updated => {
        this.pendingId.set(null);
        this.toastService.success(`${updated.name} ${updated.enabled ? 'resumed' : 'paused'}`);
        this.load();
      },
      error: () => this.pendingId.set(null)
    });
  }

  confirmDelete(m: MonitorSummary): void {
    this.monitorToDelete.set(m);
  }

  executeDelete(): void {
    const target = this.monitorToDelete();
    if (!target) return;
    this.deleting.set(true);
    this.monitorService.deleteMonitor(target.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.monitorToDelete.set(null);
        this.toastService.success(`${target.name} deleted`);
        this.load();
      },
      error: () => this.deleting.set(false)
    });
  }

  private patch(id: string, patch: Partial<MonitorSummary>): void {
    if (!this.monitors().some(m => m.id === id)) return;
    this.monitors.update(list => list.map(m => (m.id === id ? { ...m, ...patch } : m)));
    this.flashId.set(id);
    setTimeout(() => this.flashId() === id && this.flashId.set(null), 1700);
  }
}
