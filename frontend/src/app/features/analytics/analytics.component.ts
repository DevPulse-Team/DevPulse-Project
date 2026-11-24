import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { MonitorService } from '../../core/services/monitor.service';
import { RealtimeService } from '../../core/services/realtime.service';
import {
  AnalyticsSummary,
  AvailabilityPoint,
  LatencyPoint,
  ErrorRatePoint,
  SlowestMonitor
} from '../../core/models/analytics.model';
import { MonitorSummary } from '../../core/models/monitor.model';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import type { EChartsOption } from 'echarts';

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ChartComponent],
  template: `
    <div class="space-y-6">
      <!-- Page Header & Filter Controls -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Analytics</h1>
          <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Uptime, error rate, and percentile latency distributions (P50 / P95 / P99)
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <!-- Monitor Filter -->
          <div class="w-48">
            <select
              [(ngModel)]="selectedMonitorId"
              (ngModelChange)="onFilterChange()"
              class="bg-white border border-gray-300 text-gray-900 text-xs rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-800 dark:border-gray-700 dark:text-white shadow-sm"
            >
              <option value="">All Monitors</option>
              @for (m of monitors(); track m.id) {
                <option [value]="m.id">{{ m.name }}</option>
              }
            </select>
          </div>

          <!-- Range Selector -->
          <select
            [(ngModel)]="selectedRange"
            (ngModelChange)="onFilterChange()"
            class="bg-white border border-gray-300 text-gray-900 text-xs rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 dark:bg-gray-800 dark:border-gray-700 dark:text-white shadow-sm"
          >
            <option value="1h">Last 1 hour</option>
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </div>
      </div>

      @if (loading()) {
        <div class="p-12 text-center text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <div class="inline-block animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full mb-3"></div>
          <div>Loading detailed analytics...</div>
        </div>
      } @else if (!hasData()) {
        <div class="p-12 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <div class="w-16 h-16 mx-auto mb-4 text-gray-400 dark:text-gray-500">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
            </svg>
          </div>
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-1">No metrics available yet</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
            Metrics aggregation rollups will appear once automated checks have been recorded for the selected range.
          </p>
        </div>
      } @else {
        <!-- Summary Cards Grid -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <!-- Uptime -->
          <div class="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <span class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Uptime</span>
            <div class="text-2xl font-bold text-gray-900 dark:text-white mt-1">
              {{ summary()?.globalUptimePct != null ? summary()!.globalUptimePct + '%' : '100%' }}
            </div>
          </div>

          <!-- Avg Latency -->
          <div class="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <span class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Avg Latency</span>
            <div class="text-2xl font-bold text-gray-900 dark:text-white mt-1">
              {{ summary()?.avgLatencyMs != null ? summary()!.avgLatencyMs + 'ms' : '—' }}
            </div>
          </div>

          <!-- P50 -->
          <div class="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <span class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">P50 Latency</span>
            <div class="text-2xl font-bold text-gray-900 dark:text-white mt-1">
              {{ summary()?.p50LatencyMs != null ? summary()!.p50LatencyMs + 'ms' : '—' }}
            </div>
          </div>

          <!-- P95 -->
          <div class="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <span class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">P95 Latency</span>
            <div class="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {{ summary()?.p95LatencyMs != null ? summary()!.p95LatencyMs + 'ms' : '—' }}
            </div>
          </div>

          <!-- P99 -->
          <div class="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <span class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">P99 Latency</span>
            <div class="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
              {{ summary()?.p99LatencyMs != null ? summary()!.p99LatencyMs + 'ms' : '—' }}
            </div>
          </div>

          <!-- Error Rate -->
          <div class="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <span class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Error Rate</span>
            <div class="text-2xl font-bold text-gray-900 dark:text-white mt-1">
              {{ summary()?.errorRatePct != null ? summary()!.errorRatePct + '%' : '0%' }}
            </div>
          </div>
        </div>

        <!-- Latency Percentiles Distribution Chart -->
        <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h3 class="text-base font-bold text-gray-900 dark:text-white">Latency Percentile Distribution (P50 / P95 / P99)</h3>
              <p class="text-xs text-gray-500 dark:text-gray-400">Response time percentiles calculated across check intervals</p>
            </div>
          </div>
          @if (latencyChartOption(); as opt) {
            <app-chart [options]="opt" height="320px"></app-chart>
          } @else {
            <div class="h-64 flex items-center justify-center text-xs text-gray-400">No latency samples for this range</div>
          }
        </div>

        <!-- Two Column Charts: Uptime & Error Rate -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <!-- Availability / Uptime Series -->
          <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <div class="mb-4">
              <h3 class="text-base font-bold text-gray-900 dark:text-white">Availability Trend</h3>
              <p class="text-xs text-gray-500 dark:text-gray-400">Uptime percentage across check intervals</p>
            </div>
            @if (availabilityChartOption(); as opt) {
              <app-chart [options]="opt" height="280px"></app-chart>
            } @else {
              <div class="h-56 flex items-center justify-center text-xs text-gray-400">No availability data</div>
            }
          </div>

          <!-- Error Rate Series -->
          <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <div class="mb-4">
              <h3 class="text-base font-bold text-gray-900 dark:text-white">Error Rate Trend</h3>
              <p class="text-xs text-gray-500 dark:text-gray-400">Percentage of failed checks per aggregation window</p>
            </div>
            @if (errorRateChartOption(); as opt) {
              <app-chart [options]="opt" height="280px"></app-chart>
            } @else {
              <div class="h-56 flex items-center justify-center text-xs text-gray-400">No error rate data</div>
            }
          </div>
        </div>

        <!-- Slowest Endpoints Ranking Table -->
        <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
          <div class="p-5 border-b border-gray-200 dark:border-gray-700">
            <h3 class="text-base font-bold text-gray-900 dark:text-white">Slowest Endpoints Ranking</h3>
            <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Top latency bottlenecks ranked by P95 response time
            </p>
          </div>

          @if (slowestMonitors().length === 0) {
            <div class="p-8 text-center text-xs text-gray-500 dark:text-gray-400">
              No slow endpoints detected in this window.
            </div>
          } @else {
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm text-gray-500 dark:text-gray-400">
                <thead class="text-xs uppercase bg-gray-50 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300">
                  <tr>
                    <th scope="col" class="px-6 py-3">Rank</th>
                    <th scope="col" class="px-6 py-3">Monitor Endpoint</th>
                    <th scope="col" class="px-6 py-3">P95 Latency</th>
                    <th scope="col" class="px-6 py-3">Avg Latency</th>
                    <th scope="col" class="px-6 py-3">Checks Sampled</th>
                    <th scope="col" class="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
                  @for (slow of slowestMonitors(); track slow.monitorId; let i = $index) {
                    <tr class="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                      <td class="px-6 py-4 font-bold text-gray-900 dark:text-white">
                        #{{ i + 1 }}
                      </td>
                      <td class="px-6 py-4 font-medium text-gray-900 dark:text-white">
                        {{ slow.name }}
                      </td>
                      <td class="px-6 py-4 font-mono font-bold text-amber-600 dark:text-amber-400">
                        {{ slow.p95Ms != null ? slow.p95Ms + 'ms' : '—' }}
                      </td>
                      <td class="px-6 py-4 font-mono">
                        {{ slow.avgMs != null ? slow.avgMs + 'ms' : '—' }}
                      </td>
                      <td class="px-6 py-4 text-xs font-mono">
                        {{ slow.checksCount }}
                      </td>
                      <td class="px-6 py-4 text-right">
                        <a
                          [routerLink]="['/monitors', slow.monitorId]"
                          class="px-3 py-1.5 text-xs font-medium text-primary-600 bg-primary-50 rounded-lg hover:bg-primary-100 dark:bg-gray-700 dark:text-primary-400 dark:hover:bg-gray-600"
                        >
                          View Details &rarr;
                        </a>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      }
    </div>
  `
})
export class AnalyticsComponent implements OnInit, OnDestroy {
  private analyticsService = inject(AnalyticsService);
  private monitorService = inject(MonitorService);
  readonly realtimeService = inject(RealtimeService);

  readonly loading = signal<boolean>(true);
  readonly hasData = signal<boolean>(false);
  readonly summary = signal<AnalyticsSummary | null>(null);
  readonly monitors = signal<MonitorSummary[]>([]);
  readonly slowestMonitors = signal<SlowestMonitor[]>([]);

  readonly latencyChartOption = signal<EChartsOption | null>(null);
  readonly availabilityChartOption = signal<EChartsOption | null>(null);
  readonly errorRateChartOption = signal<EChartsOption | null>(null);

  selectedRange = '24h';
  selectedMonitorId = '';
  private subs = new Subscription();

  ngOnInit(): void {
    this.loadMonitorsFilter();
    this.loadAnalytics();

    // Listen to resync and metric events to refresh analytics
    this.subs.add(
      this.realtimeService.resync$.subscribe(() => {
        this.loadAnalytics();
      })
    );
  }

  onFilterChange(): void {
    this.loadAnalytics();
  }

  private loadMonitorsFilter(): void {
    this.monitorService.getMonitors({ size: 100 }).subscribe({
      next: res => this.monitors.set(res.content),
      error: () => this.monitors.set([])
    });
  }

  loadAnalytics(): void {
    this.loading.set(true);
    const monitorId = this.selectedMonitorId || undefined;

    this.analyticsService.getSummary(this.selectedRange, monitorId).subscribe({
      next: summaryData => {
        this.summary.set(summaryData);
        if (summaryData.checksCount > 0 || summaryData.totalMonitors > 0) {
          this.hasData.set(true);
          this.loadCharts(monitorId);
          this.loadSlowest();
        } else {
          this.hasData.set(false);
          this.loading.set(false);
        }
      },
      error: () => {
        this.hasData.set(false);
        this.loading.set(false);
      }
    });
  }

  private loadSlowest(): void {
    this.analyticsService.getSlowestMonitors(this.selectedRange, 5).subscribe({
      next: list => {
        this.slowestMonitors.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.slowestMonitors.set([]);
        this.loading.set(false);
      }
    });
  }

  private loadCharts(monitorId?: string): void {
    // 1. Latency Percentiles (P50, P95, P99)
    this.analyticsService.getLatency(this.selectedRange, monitorId).subscribe(points => {
      const timestamps = points.map(p =>
        new Date(p.bucketStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      const p50Values = points.map(p => p.p50Ms);
      const p95Values = points.map(p => p.p95Ms);
      const p99Values = points.map(p => p.p99Ms);

      this.latencyChartOption.set({
        tooltip: { trigger: 'axis' },
        legend: { data: ['P50 (Median)', 'P95', 'P99'], top: 0 },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: timestamps, boundaryGap: false },
        yAxis: { type: 'value', name: 'ms' },
        series: [
          {
            name: 'P50 (Median)',
            type: 'line',
            data: p50Values,
            smooth: true,
            lineStyle: { width: 2, color: '#3B82F6' },
            itemStyle: { color: '#3B82F6' }
          },
          {
            name: 'P95',
            type: 'line',
            data: p95Values,
            smooth: true,
            lineStyle: { width: 2, color: '#F59E0B' },
            itemStyle: { color: '#F59E0B' }
          },
          {
            name: 'P99',
            type: 'line',
            data: p99Values,
            smooth: true,
            lineStyle: { width: 2, color: '#EF4444' },
            itemStyle: { color: '#EF4444' }
          }
        ]
      });
    });

    // 2. Availability Trend
    this.analyticsService.getAvailability(this.selectedRange, monitorId).subscribe(points => {
      const timestamps = points.map(p =>
        new Date(p.bucketStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      const values = points.map(p => p.availabilityPct);

      this.availabilityChartOption.set({
        tooltip: { trigger: 'axis' },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: timestamps, boundaryGap: false },
        yAxis: { type: 'value', min: 0, max: 100, name: '%' },
        series: [
          {
            name: 'Availability (%)',
            type: 'line',
            data: values,
            smooth: true,
            areaStyle: { opacity: 0.15 },
            lineStyle: { width: 2, color: '#10B981' },
            itemStyle: { color: '#10B981' }
          }
        ]
      });
    });

    // 3. Error Rate Trend
    this.analyticsService.getErrorRate(this.selectedRange, monitorId).subscribe(points => {
      const timestamps = points.map(p =>
        new Date(p.bucketStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      const values = points.map(p => p.errorRatePct);

      this.errorRateChartOption.set({
        tooltip: { trigger: 'axis' },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: timestamps, boundaryGap: false },
        yAxis: { type: 'value', min: 0, name: '%' },
        series: [
          {
            name: 'Error Rate (%)',
            type: 'line',
            data: values,
            smooth: true,
            lineStyle: { width: 2, color: '#EF4444' },
            itemStyle: { color: '#EF4444' }
          }
        ]
      });
    });
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
