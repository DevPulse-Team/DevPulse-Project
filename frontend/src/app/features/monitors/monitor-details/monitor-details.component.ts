import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MonitorService } from '../../../core/services/monitor.service';
import { CheckService } from '../../../core/services/check.service';
import { AlertService } from '../../../core/services/alert.service';
import { IncidentService } from '../../../core/services/incident.service';
import { AnalyticsService } from '../../../core/services/analytics.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { ToastService } from '../../../core/services/toast.service';
import { Monitor } from '../../../core/models/monitor.model';
import { CheckResult, CheckStatus } from '../../../core/models/check.model';
import { AlertRule, UpdateAlertRuleRequest } from '../../../core/models/alert.model';
import { Incident } from '../../../core/models/incident.model';
import { AnalyticsSummary, AvailabilityPoint, LatencyPoint } from '../../../core/models/analytics.model';
import { MetricUpdatedPayload, MonitorStatusChangedPayload } from '../../../core/models/realtime.model';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { ChartComponent } from '../../../shared/components/chart/chart.component';
import { RangePickerComponent } from '../../../shared/components/range-picker/range-picker.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { ErrorStateComponent } from '../../../shared/components/state/error-state.component';
import { EChartsOption } from '../../../shared/utils/echarts-theme';
import { NONE, RangeKey, bucketLabel, formatAgo, formatMs, formatPct, rangeLong } from '../../../shared/utils/format';
import { AlertRuleCardComponent } from './alert-rule-card.component';

type DetailsTab = 'overview' | 'history' | 'alert-rules' | 'incidents';
const PULSE_SIZE = 60;

@Component({
  selector: 'app-monitor-details',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, StatusBadgeComponent, ModalComponent, ChartComponent, RangePickerComponent,
    PaginationComponent, ErrorStateComponent, AlertRuleCardComponent],
  template: `
    @if (loadError(); as err) {
      <app-error-state title="This monitor could not be loaded" [traceId]="err.traceId" (retry)="loadMonitor()"></app-error-state>
    } @else if (!monitor()) {
      <div class="space-y-3"><div class="skeleton h-4 w-24"></div><div class="skeleton h-8 w-72"></div><div class="skeleton h-4 w-96"></div></div>
    } @else {
      @let m = monitor()!;
      <nav aria-label="Breadcrumb" class="mb-3 text-sm">
        <a routerLink="/monitors" class="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">Monitors</a>
      </nav>

      <header class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-3">
            <h1 class="truncate text-[1.75rem] font-semibold text-gray-900 dark:text-white">{{ m.name }}</h1>
            @if (m.enabled) {
              <app-status-badge [status]="m.status"></app-status-badge>
            } @else {
              <span class="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-500/20 dark:bg-gray-700 dark:text-gray-300">Paused</span>
            }
          </div>
          <p class="mt-1 break-all text-sm text-gray-600 dark:text-gray-300">
            <span class="font-medium text-gray-500 dark:text-gray-400">{{ m.httpMethod }}</span> {{ m.url }}
          </p>
          <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
            @if (m.enabled) {
              Checked {{ formatAgo(m.lastCheckedAt).toLowerCase() }}, every {{ m.intervalSeconds }} seconds.
              @if (m.statusChangedAt) { {{ statusLabel(m.status) }} since {{ m.statusChangedAt | date: 'MMM d, HH:mm' }}. }
            } @else {
              Paused. No checks run until you resume it.
            }
          </p>
        </div>
        <div class="flex shrink-0 flex-wrap gap-2">
          <button type="button" class="btn btn-secondary" (click)="togglePause()" [disabled]="busy()">{{ m.enabled ? 'Pause' : 'Resume' }}</button>
          <a [routerLink]="['/monitors', m.id, 'edit']" class="btn btn-secondary">Edit</a>
          <button type="button" class="btn btn-secondary text-red-700! dark:text-red-300!" (click)="deleteOpen.set(true)">Delete</button>
        </div>
      </header>

      <!-- Pulse strip: the last checks, oldest to newest. -->
      <section class="mt-6" aria-labelledby="pulse-title">
        <div class="mb-2 flex items-baseline justify-between text-xs text-gray-500 dark:text-gray-400">
          <h2 id="pulse-title">Last {{ pulse().length || PULSE_SIZE }} checks</h2>
          <span>{{ pulseSummary() }}</span>
        </div>
        <div class="flex h-9 items-stretch gap-[3px]" role="img" [attr.aria-label]="pulseSummary()">
          @for (slot of pulseSlots(); track $index) {
            <span class="flex-1 rounded-[3px]" [class]="pulseTone(slot)" [attr.title]="slot ? (slot.checkedAt | date: 'MMM d, HH:mm:ss') + ', ' + statusLabel(slot.status) + ', ' + formatMs(slot.latencyMs) : null"></span>
          }
        </div>
      </section>

      <div class="tabs mt-8" role="tablist" aria-label="Monitor sections">
        @for (t of tabs; track t.key) {
          <button type="button" role="tab" class="tab" [class.tab-active]="activeTab() === t.key"
                  [attr.aria-selected]="activeTab() === t.key" (click)="switchTab(t.key)">{{ t.label }}</button>
        }
      </div>

      <div class="mt-6" role="tabpanel">
        @switch (activeTab()) {
          @case ('overview') {
            <div class="space-y-6">
              <div class="flex justify-end">
                <app-range-picker [value]="range()" (valueChange)="setRange($event)" label="Overview time range"></app-range-picker>
              </div>
              <section class="panel grid grid-cols-2 md:grid-cols-5" aria-label="Key figures">
                @for (r of readouts(); track r.label; let i = $index) {
                  <div class="border-gray-200 p-5 dark:border-gray-700" [class.md:border-l]="i > 0">
                    <p class="text-[0.8125rem] text-gray-500 dark:text-gray-400">{{ r.label }}</p>
                    <p class="tabular mt-1.5 text-[1.375rem] font-semibold text-gray-900 dark:text-white">{{ r.value }}</p>
                  </div>
                }
              </section>
              <div class="grid gap-6 lg:grid-cols-2">
                <section class="panel">
                  <div class="panel-head"><h2 class="panel-title">Response time</h2><span class="panel-note">Average and P95</span></div>
                  <div class="px-3 pb-3">
                    <app-chart [options]="latencyOption()" height="240px" [loading]="latency() === null" [empty]="latencyEmpty()"
                               [ariaLabel]="'Response time for ' + m.name + ' over ' + rangeText()"></app-chart>
                  </div>
                </section>
                <section class="panel">
                  <div class="panel-head"><h2 class="panel-title">Availability</h2><span class="panel-note">Share of checks not down</span></div>
                  <div class="px-3 pb-3">
                    <app-chart [options]="availabilityOption()" height="240px" [loading]="availability() === null" [empty]="availabilityEmpty()"
                               [ariaLabel]="'Availability for ' + m.name + ' over ' + rangeText()"></app-chart>
                  </div>
                </section>
              </div>
              <section class="panel">
                <div class="panel-head"><h2 class="panel-title">Check configuration</h2></div>
                <dl class="grid gap-x-8 px-5 pb-5 text-sm sm:grid-cols-2">
                  @for (row of config(); track row.label) {
                    <div class="flex justify-between gap-4 border-b border-gray-100 py-2.5 dark:border-gray-700/60">
                      <dt class="text-gray-500 dark:text-gray-400">{{ row.label }}</dt>
                      <dd class="text-right text-gray-900 dark:text-white">{{ row.value }}</dd>
                    </div>
                  }
                </dl>
              </section>
            </div>
          }

          @case ('history') {
            <section class="panel overflow-hidden">
              <div class="flex flex-wrap items-center gap-1.5 border-b border-gray-100 px-5 py-3 dark:border-gray-700/60" role="radiogroup" aria-label="Filter checks by result">
                @for (f of historyFilters; track f.value) {
                  <button type="button" role="radio" [attr.aria-checked]="historyStatus() === f.value" (click)="setHistoryStatus(f.value)"
                          class="h-8 rounded-full px-3 text-[0.8125rem] font-medium ring-1 ring-inset"
                          [class]="historyStatus() === f.value ? 'bg-gray-900 text-white ring-gray-900 dark:bg-white dark:text-gray-900 dark:ring-white' : 'text-gray-600 ring-gray-300 hover:bg-gray-100 dark:text-gray-300 dark:ring-gray-600 dark:hover:bg-gray-700'">
                    {{ f.label }}
                  </button>
                }
              </div>
              @if (checks() === null) {
                <div class="space-y-3 p-5">@for (i of [1,2,3,4]; track i) { <div class="skeleton h-4 w-full"></div> }</div>
              } @else if (checks()!.length === 0) {
                <p class="px-5 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                  {{ historyStatus() ? 'No checks with this result.' : 'No checks yet. The first one runs within a few seconds of creating or resuming a monitor.' }}
                </p>
              } @else {
                <div class="overflow-x-auto">
                  <table class="data-table">
                    <thead><tr><th scope="col">Checked at</th><th scope="col">Result</th><th scope="col" class="text-right">HTTP</th><th scope="col" class="text-right">Latency</th><th scope="col">Detail</th></tr></thead>
                    <tbody>
                      @for (c of checks(); track c.id) {
                        <tr>
                          <td class="whitespace-nowrap"><time [attr.datetime]="c.checkedAt">{{ c.checkedAt | date: 'MMM d, HH:mm:ss' }}</time></td>
                          <td><app-status-badge [status]="c.status"></app-status-badge></td>
                          <td class="text-right">{{ c.httpStatus ?? NONE }}</td>
                          <td class="text-right">{{ formatMs(c.latencyMs) }}</td>
                          <td class="max-w-md text-gray-600 dark:text-gray-300">
                            {{ c.errorMessage || (c.redirectCount > 0 ? 'OK after ' + c.redirectCount + ' redirect' + (c.redirectCount > 1 ? 's' : '') : 'OK') }}
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                <app-pagination [page]="historyPage()" [size]="20" [total]="historyTotal()" (pageChange)="goToHistoryPage($event)"></app-pagination>
              }
            </section>
          }

          @case ('alert-rules') {
            @if (rules() === null) {
              <div class="grid gap-4 md:grid-cols-3">@for (i of [1,2,3]; track i) { <div class="panel h-44"></div> }</div>
            } @else {
              <p class="mb-4 max-w-prose text-sm text-gray-600 dark:text-gray-300">Every monitor has these three rules. An alert opens when a rule fires, and repeats are suppressed for the cooldown.</p>
              <div class="grid gap-4 md:grid-cols-3">
                @for (rule of rules(); track rule.id) {
                  <app-alert-rule-card [rule]="rule" [saving]="savingRuleId() === rule.id" (update)="updateRule(rule, $event)"></app-alert-rule-card>
                }
              </div>
            }
          }

          @case ('incidents') {
            <section class="panel overflow-hidden">
              @if (incidents() === null) {
                <div class="space-y-3 p-5">@for (i of [1,2,3]; track i) { <div class="skeleton h-4 w-full"></div> }</div>
              } @else if (incidents()!.length === 0) {
                <p class="px-5 py-10 text-center text-sm text-gray-500 dark:text-gray-400">No incidents for this monitor. One opens when it goes down.</p>
              } @else {
                <div class="overflow-x-auto">
                  <table class="data-table">
                    <thead><tr><th scope="col">Incident</th><th scope="col">State</th><th scope="col">Started</th><th scope="col" class="text-right">Duration</th></tr></thead>
                    <tbody>
                      @for (inc of incidents(); track inc.id) {
                        <tr>
                          <td><a [routerLink]="['/incidents', inc.id]" class="font-medium text-gray-900 hover:text-primary-700 dark:text-white dark:hover:text-primary-300">{{ inc.title }}</a></td>
                          <td class="whitespace-nowrap">
                            <span class="inline-flex items-center gap-1.5 text-sm"><span class="signal-dot" [class]="inc.status === 'RESOLVED' ? 'bg-green-500' : inc.status === 'ACKNOWLEDGED' ? 'bg-primary-500' : 'bg-red-500'" aria-hidden="true"></span>{{ lifecycle(inc.status) }}</span>
                          </td>
                          <td class="whitespace-nowrap">{{ inc.startedAt | date: 'MMM d, HH:mm' }}</td>
                          <td class="text-right">{{ formatDuration(inc.durationSeconds) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </section>
          }
        }
      </div>

      <app-modal [isOpen]="deleteOpen()" title="Delete this monitor?" [showFooter]="true" (closed)="deleteOpen.set(false)">
        <p><strong class="font-medium text-gray-900 dark:text-white">{{ m.name }}</strong> stops being checked and disappears from your dashboards. Its past alerts and incidents stay in history.</p>
        <ng-container footer>
          <button type="button" class="btn btn-secondary" (click)="deleteOpen.set(false)">Keep monitor</button>
          <button type="button" class="btn btn-danger" [disabled]="busy()" (click)="executeDelete()">{{ busy() ? 'Deleting…' : 'Delete monitor' }}</button>
        </ng-container>
      </app-modal>
    }
  `
})
export class MonitorDetailsComponent implements OnInit {
  /** Route parameter, bound through withComponentInputBinding(). */
  readonly id = input.required<string>();

  private readonly monitorService = inject(MonitorService);
  private readonly checkService = inject(CheckService);
  private readonly alertService = inject(AlertService);
  private readonly incidentService = inject(IncidentService);
  private readonly analyticsService = inject(AnalyticsService);
  private readonly realtimeService = inject(RealtimeService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly NONE = NONE;
  readonly PULSE_SIZE = PULSE_SIZE;
  readonly formatMs = formatMs;
  readonly formatAgo = formatAgo;

  readonly tabs: { key: DetailsTab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'history', label: 'History' },
    { key: 'alert-rules', label: 'Alert rules' },
    { key: 'incidents', label: 'Incidents' }
  ];
  readonly historyFilters: { value: '' | CheckStatus; label: string }[] = [
    { value: '', label: 'All results' }, { value: 'DOWN', label: 'Down' }, { value: 'DEGRADED', label: 'Degraded' }, { value: 'UP', label: 'Up' }
  ];

  readonly monitor = signal<Monitor | null>(null);
  readonly loadError = signal<{ traceId?: string } | null>(null);
  readonly activeTab = signal<DetailsTab>('overview');
  readonly busy = signal(false);
  readonly deleteOpen = signal(false);

  readonly range = signal<RangeKey>('24h');
  readonly summary = signal<AnalyticsSummary | null>(null);
  readonly latency = signal<LatencyPoint[] | null>(null);
  readonly availability = signal<AvailabilityPoint[] | null>(null);
  readonly pulse = signal<CheckResult[]>([]);

  readonly checks = signal<CheckResult[] | null>(null);
  readonly historyStatus = signal<'' | CheckStatus>('');
  readonly historyPage = signal(0);
  readonly historyTotal = signal(0);

  readonly rules = signal<AlertRule[] | null>(null);
  readonly savingRuleId = signal<string | null>(null);
  readonly incidents = signal<Incident[] | null>(null);

  readonly rangeText = computed(() => rangeLong(this.range()));

  /** Fixed number of slots so the strip never reflows; empty slots read as "no data". */
  readonly pulseSlots = computed<(CheckResult | null)[]>(() => {
    const oldestFirst = [...this.pulse()].reverse();
    return [...Array(Math.max(0, PULSE_SIZE - oldestFirst.length)).fill(null), ...oldestFirst];
  });

  readonly pulseSummary = computed(() => {
    const p = this.pulse();
    if (p.length === 0) return 'No checks yet';
    const down = p.filter(c => c.status === 'DOWN').length;
    const degraded = p.filter(c => c.status === 'DEGRADED').length;
    if (down === 0 && degraded === 0) return `All ${p.length} succeeded`;
    return [down ? `${down} down` : '', degraded ? `${degraded} degraded` : ''].filter(Boolean).join(', ');
  });

  readonly readouts = computed(() => {
    const s = this.summary();
    const m = this.monitor();
    return [
      { label: 'Uptime', value: formatPct(s?.globalUptimePct) },
      { label: 'Average', value: formatMs(s?.avgLatencyMs) },
      { label: 'P95', value: formatMs(s?.p95LatencyMs) },
      { label: 'Checks', value: s ? String(s.checksCount) : NONE },
      { label: m?.lastHttpStatus ? `Last response, HTTP ${m.lastHttpStatus}` : 'Last response', value: formatMs(m?.lastLatencyMs) }
    ];
  });

  readonly config = computed(() => {
    const m = this.monitor();
    if (!m) return [];
    return [
      { label: 'Expected status codes', value: m.expectedStatusCodes },
      { label: 'Expected keyword', value: m.expectedKeyword || 'None' },
      { label: 'Follows redirects', value: m.followRedirects ? 'Yes' : 'No' },
      { label: 'Timeout', value: formatMs(m.timeoutMs) },
      { label: 'Down after', value: `${m.failureThreshold} consecutive failure${m.failureThreshold > 1 ? 's' : ''}` },
      { label: 'Degraded above', value: formatMs(m.latencyThresholdMs) }
    ];
  });

  readonly latencyEmpty = computed(() => (this.latency() ?? []).every(p => p.avgMs === null));
  readonly availabilityEmpty = computed(() => (this.availability() ?? []).every(p => p.totalChecks === 0));

  readonly latencyOption = computed<EChartsOption>(() => {
    const points = this.latency() ?? [];
    return {
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => (v == null ? NONE : `${v} ms`) },
      legend: { bottom: 0, left: 8 },
      grid: { left: 8, right: 16, top: 12, bottom: 34, containLabel: true },
      xAxis: { type: 'category', boundaryGap: false, data: points.map(p => bucketLabel(p.bucketStart, this.range())) },
      yAxis: { type: 'value', axisLabel: { formatter: '{value} ms' } },
      series: [
        { name: 'Average', type: 'line', data: points.map(p => p.avgMs), areaStyle: { opacity: 0.08 } },
        { name: 'P95', type: 'line', data: points.map(p => p.p95Ms), lineStyle: { type: 'dashed', width: 1.6 } }
      ]
    };
  });

  readonly availabilityOption = computed<EChartsOption>(() => {
    const points = this.availability() ?? [];
    return {
      color: ['#18805a'],
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => (v == null ? 'No checks' : `${v}%`) },
      grid: { left: 8, right: 16, top: 12, bottom: 8, containLabel: true },
      xAxis: { type: 'category', boundaryGap: false, data: points.map(p => bucketLabel(p.bucketStart, this.range())) },
      yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
      series: [{ name: 'Availability', type: 'line', step: 'end', data: points.map(p => p.availabilityPct), areaStyle: { opacity: 0.08 } }]
    };
  });

  ngOnInit(): void {
    this.loadMonitor();

    this.realtimeService.monitors$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      const m = this.monitor();
      if (!m) return;
      if (event.type === 'MONITOR_STATUS_CHANGED') {
        const p = event.payload as MonitorStatusChangedPayload;
        if (p.monitorId === m.id) this.monitor.set({ ...m, status: p.status, statusChangedAt: p.changedAt });
      } else if (event.type === 'METRIC_UPDATED') {
        const p = event.payload as MetricUpdatedPayload;
        if (p.monitorId !== m.id) return;
        this.monitor.set({ ...m, lastCheckedAt: p.checkedAt, lastLatencyMs: p.latencyMs, lastHttpStatus: p.httpStatus });
        const check: CheckResult = { id: Date.now(), checkedAt: p.checkedAt, status: p.checkStatus, httpStatus: p.httpStatus,
          latencyMs: p.latencyMs, errorType: p.errorType as CheckResult['errorType'], errorMessage: null, redirectCount: 0 };
        this.pulse.update(list => [check, ...list].slice(0, PULSE_SIZE));
      }
    });
    this.realtimeService.resync$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadMonitor());
  }

  loadMonitor(): void {
    this.loadError.set(null);
    this.monitorService.getMonitor(this.id()).subscribe({
      next: m => {
        this.monitor.set(m);
        this.loadOverview();
        this.checkService.getChecks(m.id, { page: 0, size: PULSE_SIZE }).subscribe({ next: page => this.pulse.set(page.content), error: () => undefined });
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) {
          this.router.navigate(['/404'], { skipLocationChange: true });
        } else {
          this.loadError.set({ traceId: err.error?.traceId });
        }
      }
    });
  }

  switchTab(tab: DetailsTab): void {
    this.activeTab.set(tab);
    if (tab === 'history') this.loadChecks();
    if (tab === 'alert-rules') this.loadRules();
    if (tab === 'incidents') this.loadIncidents();
  }

  setRange(range: RangeKey): void {
    this.range.set(range);
    this.loadOverview();
  }

  setHistoryStatus(status: '' | CheckStatus): void {
    this.historyStatus.set(status);
    this.historyPage.set(0);
    this.loadChecks();
  }

  goToHistoryPage(page: number): void {
    this.historyPage.set(page);
    this.loadChecks();
  }

  updateRule(rule: AlertRule, request: UpdateAlertRuleRequest): void {
    this.savingRuleId.set(rule.id);
    this.alertService.updateAlertRule(this.id(), rule.id, request).subscribe({
      next: updated => {
        this.savingRuleId.set(null);
        this.rules.update(list => (list ?? []).map(r => (r.id === updated.id ? updated : r)));
        this.toastService.success('Alert rule saved');
      },
      error: () => this.savingRuleId.set(null)
    });
  }

  togglePause(): void {
    const m = this.monitor();
    if (!m) return;
    this.busy.set(true);
    (m.enabled ? this.monitorService.pauseMonitor(m.id) : this.monitorService.resumeMonitor(m.id)).subscribe({
      next: updated => {
        this.busy.set(false);
        this.monitor.set(updated);
        this.toastService.success(`${updated.name} ${updated.enabled ? 'resumed' : 'paused'}`);
      },
      error: () => this.busy.set(false)
    });
  }

  executeDelete(): void {
    const m = this.monitor();
    if (!m) return;
    this.busy.set(true);
    this.monitorService.deleteMonitor(m.id).subscribe({
      next: () => {
        this.toastService.success(`${m.name} deleted`);
        this.router.navigate(['/monitors']);
      },
      error: () => this.busy.set(false)
    });
  }

  statusLabel(status: string): string {
    return ({ UP: 'Up', DOWN: 'Down', DEGRADED: 'Degraded', UNKNOWN: 'Unknown' } as Record<string, string>)[status] ?? status;
  }

  lifecycle(status: string): string {
    return status === 'OPEN' ? 'Open' : status === 'ACKNOWLEDGED' ? 'Acknowledged' : 'Resolved';
  }

  pulseTone(check: CheckResult | null): string {
    if (!check) return 'bg-gray-200/70 dark:bg-gray-800';
    switch (check.status) {
      case 'DOWN': return 'bg-red-500';
      case 'DEGRADED': return 'bg-amber-400';
      default: return 'bg-green-500/80 dark:bg-green-500/70';
    }
  }

  formatDuration(seconds?: number | null): string {
    if (seconds === null || seconds === undefined) return 'Ongoing';
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    if (mins < 60) return `${mins}m ${seconds % 60}s`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }

  private loadOverview(): void {
    const id = this.id();
    const range = this.range();
    this.latency.set(null);
    this.availability.set(null);
    forkJoin({
      summary: this.analyticsService.getSummary(range, id),
      latency: this.analyticsService.getLatency(range, id),
      availability: this.analyticsService.getAvailability(range, id)
    }).subscribe({
      next: r => {
        this.summary.set(r.summary);
        this.latency.set(r.latency);
        this.availability.set(r.availability);
      },
      error: () => {
        this.latency.set([]);
        this.availability.set([]);
      }
    });
  }

  private loadChecks(): void {
    this.checks.set(null);
    this.checkService.getChecks(this.id(), { status: this.historyStatus() || undefined, page: this.historyPage(), size: 20 }).subscribe({
      next: res => {
        this.checks.set(res.content);
        this.historyTotal.set(res.totalElements);
      },
      error: () => this.checks.set([])
    });
  }

  private loadRules(): void {
    this.alertService.getAlertRules(this.id()).subscribe({ next: r => this.rules.set(r), error: () => this.rules.set([]) });
  }

  private loadIncidents(): void {
    this.incidents.set(null);
    this.incidentService.listIncidents({ monitorId: this.id(), size: 50 }).subscribe({
      next: res => this.incidents.set(res.content),
      error: () => this.incidents.set([])
    });
  }
}
