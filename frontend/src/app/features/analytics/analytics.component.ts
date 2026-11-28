import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { MonitorService } from '../../core/services/monitor.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { AnalyticsSummary, AvailabilityPoint, ErrorRatePoint, LatencyPoint, SlowestMonitor } from '../../core/models/analytics.model';
import { MonitorSummary } from '../../core/models/monitor.model';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { RangePickerComponent } from '../../shared/components/range-picker/range-picker.component';
import { ErrorStateComponent } from '../../shared/components/state/error-state.component';
import { EChartsOption } from '../../shared/utils/echarts-theme';
import { NONE, RangeKey, bucketLabel, formatMs, formatPct, rangeLong } from '../../shared/utils/format';

@Component({
  selector: 'app-analytics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ChartComponent, RangePickerComponent, ErrorStateComponent],
  template: `
    <header class="page-header">
      <div>
        <h1 class="page-title">Analytics</h1>
        <p class="page-lede">Availability, error rate and latency percentiles, computed from every check in the selected period.</p>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <label for="monitor-filter" class="sr-only">Monitor</label>
        <select id="monitor-filter" class="input h-9 w-56" [value]="monitorId()" (change)="setMonitor($any($event.target).value)">
          <option value="">All monitors</option>
          @for (m of monitors(); track m.id) { <option [value]="m.id">{{ m.name }}</option> }
        </select>
        <app-range-picker [value]="range()" (valueChange)="setRange($event)" label="Analytics time range"></app-range-picker>
      </div>
    </header>

    @if (error(); as err) {
      <app-error-state [traceId]="err.traceId" (retry)="load()"></app-error-state>
    } @else {
      <section class="panel grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7" aria-label="Key figures">
        @for (r of readouts(); track r.label; let i = $index) {
          <div class="border-gray-200 p-5 dark:border-gray-700" [class.xl:border-l]="i > 0">
            <p class="text-[0.8125rem] text-gray-500 dark:text-gray-400">{{ r.label }}</p>
            @if (summary()) {
              <p class="tabular mt-1.5 text-[1.375rem] font-semibold text-gray-900 dark:text-white" style="letter-spacing:-0.02em">{{ r.value }}</p>
            } @else {
              <div class="skeleton mt-2 h-6 w-16"></div>
            }
          </div>
        }
      </section>

      <section class="panel mt-6" aria-labelledby="pct-title">
        <div class="panel-head">
          <h2 id="pct-title" class="panel-title">Latency percentiles</h2>
          <span class="panel-note">P50, P95 and P99 per interval, {{ rangeText() }}</span>
        </div>
        <div class="px-3 pb-3">
          <app-chart [options]="percentileOption()" height="320px" [loading]="latency() === null" [empty]="latencyEmpty()"
                     [ariaLabel]="'Latency percentiles over ' + rangeText() + ': P50 ' + fm(summary()?.p50LatencyMs) + ', P95 ' + fm(summary()?.p95LatencyMs) + ', P99 ' + fm(summary()?.p99LatencyMs)"></app-chart>
        </div>
      </section>

      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <section class="panel" aria-labelledby="avail-title">
          <div class="panel-head"><h2 id="avail-title" class="panel-title">Availability</h2><span class="panel-note">Share of checks not down</span></div>
          <div class="px-3 pb-3">
            <app-chart [options]="availabilityOption()" height="260px" [loading]="availability() === null" [empty]="availabilityEmpty()"
                       [ariaLabel]="'Availability over ' + rangeText() + ': ' + fp(summary()?.globalUptimePct)"></app-chart>
          </div>
        </section>
        <section class="panel" aria-labelledby="err-title">
          <div class="panel-head"><h2 id="err-title" class="panel-title">Error rate</h2><span class="panel-note">Failed checks per interval</span></div>
          <div class="px-3 pb-3">
            <app-chart [options]="errorOption()" height="260px" [loading]="errors() === null" [empty]="errorsEmpty()"
                       [ariaLabel]="'Error rate over ' + rangeText() + ': ' + fp(summary()?.errorRatePct)"></app-chart>
          </div>
        </section>
      </div>

      <section class="panel mt-6 overflow-hidden" aria-labelledby="slow-title">
        <div class="panel-head">
          <h2 id="slow-title" class="panel-title">Slowest monitors</h2>
          <span class="panel-note">Ranked by P95, {{ rangeText() }}</span>
        </div>
        @if (slowest().length === 0) {
          <p class="px-5 pb-5 text-sm text-gray-500 dark:text-gray-400">No latency samples in {{ rangeText() }}.</p>
        } @else {
          <div class="overflow-x-auto">
            <table class="data-table">
              <thead><tr><th scope="col" class="w-12">Rank</th><th scope="col">Monitor</th><th scope="col" class="text-right">P95</th><th scope="col" class="text-right">Average</th><th scope="col" class="text-right">Checks</th></tr></thead>
              <tbody>
                @for (m of slowest(); track m.monitorId; let i = $index) {
                  <tr>
                    <td class="text-gray-500 dark:text-gray-400">{{ i + 1 }}</td>
                    <td><a [routerLink]="['/monitors', m.monitorId]" class="font-medium text-gray-900 hover:text-primary-700 dark:text-white dark:hover:text-primary-300">{{ m.name }}</a></td>
                    <td class="text-right font-medium text-gray-900 dark:text-white">{{ fm(m.p95Ms) }}</td>
                    <td class="text-right">{{ fm(m.avgMs) }}</td>
                    <td class="text-right">{{ m.checksCount }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }
  `
})
export class AnalyticsComponent implements OnInit {
  private readonly analyticsService = inject(AnalyticsService);
  private readonly monitorService = inject(MonitorService);
  private readonly realtimeService = inject(RealtimeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly fm = formatMs;
  readonly fp = formatPct;

  readonly range = signal<RangeKey>('24h');
  readonly monitorId = signal('');
  readonly monitors = signal<MonitorSummary[]>([]);
  readonly summary = signal<AnalyticsSummary | null>(null);
  readonly latency = signal<LatencyPoint[] | null>(null);
  readonly availability = signal<AvailabilityPoint[] | null>(null);
  readonly errors = signal<ErrorRatePoint[] | null>(null);
  readonly slowest = signal<SlowestMonitor[]>([]);
  readonly error = signal<{ traceId?: string } | null>(null);

  readonly rangeText = computed(() => rangeLong(this.range()));

  readonly readouts = computed(() => {
    const s = this.summary();
    return [
      { label: 'Uptime', value: formatPct(s?.globalUptimePct) },
      { label: 'Error rate', value: formatPct(s?.errorRatePct) },
      { label: 'Checks', value: s ? String(s.checksCount) : NONE },
      { label: 'Average', value: formatMs(s?.avgLatencyMs) },
      { label: 'P50', value: formatMs(s?.p50LatencyMs) },
      { label: 'P95', value: formatMs(s?.p95LatencyMs) },
      { label: 'P99', value: formatMs(s?.p99LatencyMs) }
    ];
  });

  readonly latencyEmpty = computed(() => (this.latency() ?? []).every(p => p.p50Ms === null));
  readonly availabilityEmpty = computed(() => (this.availability() ?? []).every(p => p.totalChecks === 0));
  readonly errorsEmpty = computed(() => (this.errors() ?? []).every(p => p.totalChecks === 0));

  readonly percentileOption = computed<EChartsOption>(() => {
    const points = this.latency() ?? [];
    return {
      color: ['#4a6ade', '#bd7d1a', '#c2362b'],
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => (v == null ? NONE : `${v} ms`) },
      legend: { bottom: 0, left: 8 },
      grid: { left: 8, right: 16, top: 16, bottom: 36, containLabel: true },
      xAxis: { type: 'category', boundaryGap: false, data: points.map(p => bucketLabel(p.bucketStart, this.range())) },
      yAxis: { type: 'value', axisLabel: { formatter: '{value} ms' } },
      series: [
        { name: 'P50', type: 'line', data: points.map(p => p.p50Ms) },
        { name: 'P95', type: 'line', data: points.map(p => p.p95Ms) },
        { name: 'P99', type: 'line', data: points.map(p => p.p99Ms), lineStyle: { type: 'dashed', width: 1.6 } }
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
    this.monitorService.getMonitors({ size: 100 }).subscribe({ next: res => this.monitors.set(res.content), error: () => undefined });
    this.load();
    this.realtimeService.resync$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
  }

  setRange(range: RangeKey): void {
    this.range.set(range);
    this.load();
  }

  setMonitor(id: string): void {
    this.monitorId.set(id);
    this.load();
  }

  load(): void {
    const range = this.range();
    const monitorId = this.monitorId() || undefined;
    this.error.set(null);
    this.summary.set(null);
    this.latency.set(null);
    this.availability.set(null);
    this.errors.set(null);
    forkJoin({
      summary: this.analyticsService.getSummary(range, monitorId),
      latency: this.analyticsService.getLatency(range, monitorId),
      availability: this.analyticsService.getAvailability(range, monitorId),
      errors: this.analyticsService.getErrorRate(range, monitorId),
      slowest: this.analyticsService.getSlowestMonitors(range, 5)
    }).subscribe({
      next: r => {
        this.summary.set(r.summary);
        this.latency.set(r.latency);
        this.availability.set(r.availability);
        this.errors.set(r.errors);
        this.slowest.set(r.slowest);
      },
      error: (err: HttpErrorResponse) => this.error.set({ traceId: err.error?.traceId })
    });
  }
}
