import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { MonitorService } from '../../core/services/monitor.service';
import { AlertService } from '../../core/services/alert.service';
import { IncidentService } from '../../core/services/incident.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { MetricUpdatedPayload, MonitorStatusChangedPayload } from '../../core/models/realtime.model';
import { AnalyticsSummary, AvailabilityPoint, ErrorRatePoint, LatencyPoint, SlowestMonitor } from '../../core/models/analytics.model';
import { MonitorSummary } from '../../core/models/monitor.model';
import { Alert } from '../../core/models/alert.model';
import { Incident } from '../../core/models/incident.model';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { RangePickerComponent } from '../../shared/components/range-picker/range-picker.component';
import { ErrorStateComponent } from '../../shared/components/state/error-state.component';
import { EChartsOption } from '../../shared/utils/echarts-theme';
import { NONE, RangeKey, bucketLabel, formatAgo, formatMs, formatPct, rangeLong } from '../../shared/utils/format';

interface Readout {
  label: string;
  value: string;
  tone?: string;
  hint?: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, StatusBadgeComponent, ChartComponent, RangePickerComponent, ErrorStateComponent],
  template: `
    <div class="space-y-6">
      <header class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div class="min-w-0">
          @if (summary(); as s) {
            <p class="mb-2 flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
              <span class="signal-dot" [class]="headline().dot" aria-hidden="true"></span>
              Dashboard
            </p>
            <h1 class="text-[1.75rem] font-semibold text-gray-900 sm:text-[2.125rem] dark:text-white" aria-live="polite">
              {{ headline().text }}
            </h1>
            <p class="mt-2 text-sm text-gray-500 dark:text-gray-400">
              @if (s.checksCount > 0) {
                {{ s.checksCount }} checks in {{ rangeText() }}, {{ formatPct(s.errorRatePct) }} failed.
              } @else if (s.totalMonitors > 0) {
                No checks recorded in {{ rangeText() }} yet.
              } @else {
                Add an endpoint and DevPulse starts checking it within seconds.
              }
            </p>
          } @else {
            <h1 class="page-title">Dashboard</h1>
          }
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <app-range-picker [value]="range()" (valueChange)="setRange($event)" label="Dashboard time range"></app-range-picker>
          <a routerLink="/monitors/new" class="btn btn-primary">
            <svg class="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>
            Add monitor
          </a>
        </div>
      </header>

      @if (error(); as err) {
        <app-error-state [traceId]="err.traceId" (retry)="load()"></app-error-state>
      } @else if (!summary()) {
        <div class="panel grid grid-cols-2 divide-gray-200 sm:grid-cols-3 xl:grid-cols-6 dark:divide-gray-700">
          @for (i of [1,2,3,4,5,6]; track i) {
            <div class="space-y-3 p-5"><div class="skeleton h-3 w-20"></div><div class="skeleton h-7 w-16"></div></div>
          }
        </div>
        <div class="grid gap-6 xl:grid-cols-3">
          <div class="panel h-80 xl:col-span-2"></div>
          <div class="panel h-80"></div>
        </div>
      } @else if (summary()!.totalMonitors === 0) {
        <section class="panel flex flex-col items-start gap-4 p-8 sm:p-10">
          <svg class="h-10 w-10 text-primary-600 dark:text-primary-400" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21h8l3.5-9 6 18 4.5-13 2.5 4H36"/></svg>
          <div>
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">No endpoints are being watched</h2>
            <p class="mt-1 max-w-prose text-sm text-gray-600 dark:text-gray-300">
              Add the URL of an API or website. DevPulse requests it on a schedule from outside your network
              and records availability, latency and failures here.
            </p>
          </div>
          <a routerLink="/monitors/new" class="btn btn-primary">Add your first monitor</a>
        </section>
      } @else {
        @let s = summary()!;
        <section class="panel grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6" aria-label="Key figures">
          @for (r of readouts(); track r.label; let i = $index) {
            <div class="readout p-5" [class.readout-sep]="i > 0">
              <p class="text-[0.8125rem] text-gray-500 dark:text-gray-400">{{ r.label }}</p>
              <p class="tabular mt-1.5 text-[1.625rem] font-semibold leading-none text-gray-900 dark:text-white" [class]="r.tone ?? ''" style="letter-spacing:-0.02em">{{ r.value }}</p>
              @if (r.hint) {
                <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">{{ r.hint }}</p>
              }
            </div>
          }
        </section>

        <div class="grid gap-6 xl:grid-cols-3">
          <section class="panel xl:col-span-2" aria-labelledby="latency-title">
            <div class="panel-head">
              <h2 id="latency-title" class="panel-title">Response time</h2>
              <span class="panel-note">Average and P95 per interval</span>
            </div>
            <div class="px-3 pb-3">
              <app-chart [options]="latencyOption()" height="280px" [loading]="latency() === null" [empty]="latencyEmpty()"
                         [ariaLabel]="'Response time over ' + rangeText() + '. Average ' + formatMs(s.avgLatencyMs) + ', P95 ' + formatMs(s.p95LatencyMs) + '.'"></app-chart>
            </div>
          </section>

          <section class="panel flex flex-col" aria-labelledby="percentiles-title">
            <div class="panel-head">
              <h2 id="percentiles-title" class="panel-title">Latency percentiles</h2>
              <a routerLink="/analytics" class="text-sm font-medium text-primary-700 hover:underline dark:text-primary-300">Analytics</a>
            </div>
            <dl class="grid grid-cols-4 gap-2 px-5 pb-4">
              @for (p of percentiles(); track p.label) {
                <div>
                  <dt class="text-xs text-gray-500 dark:text-gray-400">{{ p.label }}</dt>
                  <dd class="mt-1 text-[0.9375rem] font-semibold text-gray-900 dark:text-white">{{ p.value }}</dd>
                </div>
              }
            </dl>
            <div class="border-t border-gray-100 px-5 py-3 dark:border-gray-700">
              <h3 class="text-xs font-medium text-gray-500 dark:text-gray-400">Slowest monitors by P95</h3>
            </div>
            <ol class="flex-1 space-y-3 px-5 pb-5">
              @for (m of slowest(); track m.monitorId) {
                <li>
                  <div class="flex items-baseline justify-between gap-3 text-sm">
                    <a [routerLink]="['/monitors', m.monitorId]" class="truncate font-medium text-gray-800 hover:text-primary-700 dark:text-gray-200 dark:hover:text-primary-300">{{ m.name }}</a>
                    <span class="tabular shrink-0 text-gray-600 dark:text-gray-300">{{ formatMs(m.p95Ms) }}</span>
                  </div>
                  <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700" aria-hidden="true">
                    <div class="h-full rounded-full bg-primary-500" [style.width.%]="barWidth(m.p95Ms)"></div>
                  </div>
                </li>
              } @empty {
                <li class="text-sm text-gray-500 dark:text-gray-400">No latency samples in {{ rangeText() }}.</li>
              }
            </ol>
          </section>
        </div>

        <div class="grid gap-6 lg:grid-cols-2">
          <section class="panel" aria-labelledby="availability-title">
            <div class="panel-head">
              <h2 id="availability-title" class="panel-title">Availability</h2>
              <span class="panel-note">Share of checks that were not down</span>
            </div>
            <div class="px-3 pb-3">
              <app-chart [options]="availabilityOption()" height="220px" [loading]="availability() === null" [empty]="availabilityEmpty()"
                         [ariaLabel]="'Availability over ' + rangeText() + ': ' + formatPct(s.globalUptimePct)"></app-chart>
            </div>
          </section>
          <section class="panel" aria-labelledby="errors-title">
            <div class="panel-head">
              <h2 id="errors-title" class="panel-title">Error rate</h2>
              <span class="panel-note">Failed checks per interval</span>
            </div>
            <div class="px-3 pb-3">
              <app-chart [options]="errorOption()" height="220px" [loading]="errors() === null" [empty]="errorsEmpty()"
                         [ariaLabel]="'Error rate over ' + rangeText() + ': ' + formatPct(s.errorRatePct)"></app-chart>
            </div>
          </section>
        </div>

        <div class="grid gap-6 lg:grid-cols-2">
          <section class="panel" aria-labelledby="alerts-title">
            <div class="panel-head">
              <h2 id="alerts-title" class="panel-title">Recent alerts</h2>
              <a routerLink="/alerts" class="text-sm font-medium text-primary-700 hover:underline dark:text-primary-300">All alerts</a>
            </div>
            <ul class="divide-y divide-gray-100 dark:divide-gray-700/60">
              @for (a of recentAlerts(); track a.id) {
                <li class="flex items-center gap-3 px-5 py-3">
                  <span class="signal-dot" [class]="a.status === 'RESOLVED' ? 'bg-gray-300 dark:bg-gray-600' : (a.severity === 'CRITICAL' ? 'bg-red-500' : 'bg-amber-500')" aria-hidden="true"></span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm text-gray-900 dark:text-white">{{ a.title }}</p>
                    <p class="truncate text-xs text-gray-500 dark:text-gray-400">{{ a.monitorName }}, {{ formatAgo(a.lastTriggeredAt) }}</p>
                  </div>
                  <span class="shrink-0 text-xs font-medium" [class]="a.status === 'RESOLVED' ? 'text-gray-500 dark:text-gray-400' : (a.severity === 'CRITICAL' ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300')">
                    {{ a.status === 'RESOLVED' ? 'Resolved' : (a.severity === 'CRITICAL' ? 'Critical' : 'Warning') }}
                  </span>
                </li>
              } @empty {
                <li class="px-5 pb-5 text-sm text-gray-500 dark:text-gray-400">No alert has fired. Thresholds are set per monitor under Alert rules.</li>
              }
            </ul>
          </section>
          <section class="panel" aria-labelledby="incidents-title">
            <div class="panel-head">
              <h2 id="incidents-title" class="panel-title">Recent incidents</h2>
              <a routerLink="/incidents" class="text-sm font-medium text-primary-700 hover:underline dark:text-primary-300">All incidents</a>
            </div>
            <ul class="divide-y divide-gray-100 dark:divide-gray-700/60">
              @for (inc of recentIncidents(); track inc.id) {
                <li>
                  <a [routerLink]="['/incidents', inc.id]" class="flex items-center gap-3 px-5 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/30">
                    <span class="signal-dot" [class]="inc.status === 'RESOLVED' ? 'bg-green-500' : (inc.status === 'ACKNOWLEDGED' ? 'bg-primary-500' : 'bg-red-500')" aria-hidden="true"></span>
                    <div class="min-w-0 flex-1">
                      <p class="truncate text-sm text-gray-900 dark:text-white">{{ inc.title }}</p>
                      <p class="truncate text-xs text-gray-500 dark:text-gray-400">{{ inc.monitorName }}, started {{ formatAgo(inc.startedAt) }}</p>
                    </div>
                    <span class="shrink-0 text-xs font-medium text-gray-600 dark:text-gray-300">{{ lifecycle(inc.status) }}</span>
                  </a>
                </li>
              } @empty {
                <li class="px-5 pb-5 text-sm text-gray-500 dark:text-gray-400">No incidents. One opens automatically when a monitor goes down.</li>
              }
            </ul>
          </section>
        </div>

        <section class="panel overflow-hidden" aria-labelledby="monitors-title">
          <div class="panel-head">
            <h2 id="monitors-title" class="panel-title">Monitors</h2>
            <a routerLink="/monitors" class="text-sm font-medium text-primary-700 hover:underline dark:text-primary-300">Manage monitors</a>
          </div>
          <div class="overflow-x-auto">
            <table class="data-table">
              <thead>
                <tr>
                  <th scope="col">Monitor</th>
                  <th scope="col">Status</th>
                  <th scope="col" class="text-right">Last response</th>
                  <th scope="col" class="text-right">Uptime 24h</th>
                  <th scope="col" class="text-right">Last check</th>
                </tr>
              </thead>
              <tbody>
                @for (m of monitors(); track m.id) {
                  <tr [class.live-flash]="flashId() === m.id">
                    <td class="max-w-[22rem]">
                      <a [routerLink]="['/monitors', m.id]" class="block truncate font-medium text-gray-900 hover:text-primary-700 dark:text-white dark:hover:text-primary-300">{{ m.name }}</a>
                      <span class="block truncate text-xs text-gray-500 dark:text-gray-400">{{ m.url }}</span>
                    </td>
                    <td><app-status-badge [status]="m.enabled ? m.status : 'UNKNOWN'"></app-status-badge></td>
                    <td class="text-right">{{ formatMs(m.lastLatencyMs) }}@if (m.lastHttpStatus) {<span class="ml-1.5 text-xs text-gray-500 dark:text-gray-400">{{ m.lastHttpStatus }}</span>}</td>
                    <td class="text-right">{{ formatPct(m.uptime24hPct) }}</td>
                    <td class="text-right text-gray-500 dark:text-gray-400">{{ m.enabled ? formatAgo(m.lastCheckedAt) : 'Paused' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    .readout-sep { box-shadow: inset 1px 0 0 var(--dp-line); }
    @media (max-width: 1279.98px) {
      .readout { border-top: 1px solid var(--dp-line); }
    }
    @media (min-width: 640px) and (max-width: 1279.98px) {
      .readout:nth-child(-n+3) { border-top: 0; }
      .readout:nth-child(3n+1) { box-shadow: none; }
    }
    @media (max-width: 639.98px) {
      .readout:nth-child(-n+2) { border-top: 0; }
      .readout:nth-child(odd) { box-shadow: none; }
    }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly analyticsService = inject(AnalyticsService);
  private readonly monitorService = inject(MonitorService);
  private readonly alertService = inject(AlertService);
  private readonly incidentService = inject(IncidentService);
  private readonly realtimeService = inject(RealtimeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly formatMs = formatMs;
  readonly formatPct = formatPct;
  readonly formatAgo = formatAgo;

  readonly range = signal<RangeKey>('24h');
  readonly summary = signal<AnalyticsSummary | null>(null);
  readonly error = signal<{ traceId?: string } | null>(null);
  readonly monitors = signal<MonitorSummary[]>([]);
  readonly recentAlerts = signal<Alert[]>([]);
  readonly recentIncidents = signal<Incident[]>([]);
  readonly latency = signal<LatencyPoint[] | null>(null);
  readonly availability = signal<AvailabilityPoint[] | null>(null);
  readonly errors = signal<ErrorRatePoint[] | null>(null);
  readonly slowest = signal<SlowestMonitor[]>([]);
  readonly flashId = signal<string | null>(null);

  private softRefreshTimer: ReturnType<typeof setInterval> | null = null;
  private flashTimer: ReturnType<typeof setTimeout> | null = null;

  readonly rangeText = computed(() => rangeLong(this.range()));

  /** The hero: a plain-language answer to "is anything broken right now?". */
  readonly headline = computed(() => {
    const s = this.summary();
    if (!s || s.totalMonitors === 0) return { text: 'Nothing to watch yet', dot: 'bg-gray-400' };
    const n = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
    if (s.down > 0) {
      return { text: `${n(s.down, 'monitor')} ${s.down === 1 ? 'is' : 'are'} down`, dot: 'bg-red-500' };
    }
    if (s.degraded > 0) {
      return { text: `${n(s.degraded, 'monitor')} ${s.degraded === 1 ? 'is' : 'are'} degraded`, dot: 'bg-amber-500' };
    }
    if (s.up === s.totalMonitors) {
      return { text: s.totalMonitors === 1 ? 'Your monitor is up' : `All ${s.totalMonitors} monitors are up`, dot: 'bg-green-500' };
    }
    return { text: `${s.up} of ${n(s.totalMonitors, 'monitor')} up, ${s.unknown} waiting for a first check`, dot: 'bg-gray-400' };
  });

  readonly readouts = computed<Readout[]>(() => {
    const s = this.summary();
    if (!s) return [];
    return [
      { label: 'Monitors', value: String(s.totalMonitors), hint: s.unknown > 0 ? `${s.unknown} unknown or paused` : undefined },
      { label: 'Up', value: String(s.up), tone: s.up > 0 ? 'text-green-700! dark:text-green-300!' : undefined },
      { label: 'Down', value: String(s.down), tone: s.down > 0 ? 'text-red-700! dark:text-red-300!' : undefined },
      { label: 'Degraded', value: String(s.degraded), tone: s.degraded > 0 ? 'text-amber-700! dark:text-amber-300!' : undefined },
      { label: 'Uptime', value: formatPct(s.globalUptimePct), hint: this.range() },
      { label: 'Active incidents', value: String(s.activeIncidents), tone: s.activeIncidents > 0 ? 'text-red-700! dark:text-red-300!' : undefined }
    ];
  });

  readonly percentiles = computed(() => {
    const s = this.summary();
    return [
      { label: 'Average', value: formatMs(s?.avgLatencyMs) },
      { label: 'P50', value: formatMs(s?.p50LatencyMs) },
      { label: 'P95', value: formatMs(s?.p95LatencyMs) },
      { label: 'P99', value: formatMs(s?.p99LatencyMs) }
    ];
  });

  readonly latencyEmpty = computed(() => (this.latency() ?? []).every(p => p.avgMs === null));
  readonly availabilityEmpty = computed(() => (this.availability() ?? []).every(p => p.totalChecks === 0));
  readonly errorsEmpty = computed(() => (this.errors() ?? []).every(p => p.totalChecks === 0));

  readonly latencyOption = computed<EChartsOption>(() => {
    const points = this.latency() ?? [];
    return {
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => (v == null ? NONE : `${v} ms`) },
      legend: { bottom: 0, left: 8 },
      grid: { left: 8, right: 16, top: 16, bottom: 36, containLabel: true },
      xAxis: { type: 'category', boundaryGap: false, data: points.map(p => bucketLabel(p.bucketStart, this.range())) },
      yAxis: { type: 'value', axisLabel: { formatter: '{value} ms' } },
      series: [
        { name: 'Average', type: 'line', data: points.map(p => p.avgMs), connectNulls: false,
          areaStyle: { opacity: 0.08 } },
        { name: 'P95', type: 'line', data: points.map(p => p.p95Ms), connectNulls: false, lineStyle: { type: 'dashed', width: 1.6 } }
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

  readonly errorOption = computed<EChartsOption>(() => {
    const points = this.errors() ?? [];
    return {
      color: ['#c2362b'],
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => (v == null ? 'No checks' : `${v}%`) },
      grid: { left: 8, right: 16, top: 12, bottom: 8, containLabel: true },
      xAxis: { type: 'category', data: points.map(p => bucketLabel(p.bucketStart, this.range())) },
      yAxis: { type: 'value', axisLabel: { formatter: '{value}%' } },
      series: [{ name: 'Error rate', type: 'bar', data: points.map(p => p.errorRatePct) }]
    };
  });

  ngOnInit(): void {
    this.load();

    this.realtimeService.resync$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());

    this.realtimeService.monitors$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      if (event.type === 'MONITOR_STATUS_CHANGED') {
        const p = event.payload as MonitorStatusChangedPayload;
        this.patchMonitor(p.monitorId, { status: p.status, lastLatencyMs: p.latencyMs, lastHttpStatus: p.httpStatus, lastCheckedAt: p.changedAt });
        this.reloadSummary();
      } else if (event.type === 'METRIC_UPDATED') {
        const p = event.payload as MetricUpdatedPayload;
        this.patchMonitor(p.monitorId, { lastLatencyMs: p.latencyMs, lastHttpStatus: p.httpStatus, lastCheckedAt: p.checkedAt });
      }
    });

    this.realtimeService.alerts$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadActivity());
    this.realtimeService.incidents$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadActivity();
      this.reloadSummary();
    });

    // Spec: a periodic soft refresh keeps the view correct while the live connection is down.
    this.softRefreshTimer = setInterval(() => {
      if (this.realtimeService.connectionState() !== 'CONNECTED') {
        this.load();
      }
    }, 60000);
  }

  ngOnDestroy(): void {
    if (this.softRefreshTimer) clearInterval(this.softRefreshTimer);
    if (this.flashTimer) clearTimeout(this.flashTimer);
  }

  setRange(range: RangeKey): void {
    if (range === this.range()) return;
    this.range.set(range);
    this.latency.set(null);
    this.availability.set(null);
    this.errors.set(null);
    this.load();
  }

  load(): void {
    this.error.set(null);
    this.analyticsService.getSummary(this.range()).subscribe({
      next: summary => {
        this.summary.set(summary);
        if (summary.totalMonitors > 0) {
          this.loadSeries();
          this.loadActivity();
          this.monitorService.getMonitors({ size: 10 }).subscribe({ next: page => this.monitors.set(page.content), error: () => undefined });
        }
      },
      error: (err: HttpErrorResponse) => this.error.set({ traceId: err.error?.traceId })
    });
  }

  lifecycle(status: string): string {
    return status === 'OPEN' ? 'Open' : status === 'ACKNOWLEDGED' ? 'Acknowledged' : 'Resolved';
  }

  barWidth(value: number | null): number {
    const max = Math.max(...this.slowest().map(m => m.p95Ms ?? 0), 1);
    return value ? Math.max(4, (value / max) * 100) : 0;
  }

  private reloadSummary(): void {
    this.analyticsService.getSummary(this.range()).subscribe({ next: s => this.summary.set(s), error: () => undefined });
  }

  private loadSeries(): void {
    const range = this.range();
    forkJoin({
      latency: this.analyticsService.getLatency(range),
      availability: this.analyticsService.getAvailability(range),
      errors: this.analyticsService.getErrorRate(range),
      slowest: this.analyticsService.getSlowestMonitors(range, 5)
    }).subscribe({
      next: r => {
        this.latency.set(r.latency);
        this.availability.set(r.availability);
        this.errors.set(r.errors);
        this.slowest.set(r.slowest);
      },
      error: () => {
        this.latency.set([]);
        this.availability.set([]);
        this.errors.set([]);
      }
    });
  }

  private loadActivity(): void {
    this.alertService.listAlerts({ size: 5 }).subscribe({ next: r => this.recentAlerts.set(r.content), error: () => undefined });
    this.incidentService.listIncidents({ size: 5 }).subscribe({ next: r => this.recentIncidents.set(r.content), error: () => undefined });
  }

  private patchMonitor(id: string, patch: Partial<MonitorSummary>): void {
    this.monitors.update(list => list.map(m => (m.id === id ? { ...m, ...patch } : m)));
    this.flashId.set(null);
    queueMicrotask(() => this.flashId.set(id));
    if (this.flashTimer) clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => this.flashId.set(null), 1700);
  }
}
