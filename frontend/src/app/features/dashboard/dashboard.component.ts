import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { MonitorService } from '../../core/services/monitor.service';
import { AlertService } from '../../core/services/alert.service';
import { IncidentService } from '../../core/services/incident.service';
import { RealtimeService } from '../../core/services/realtime.service';
import {
  MonitorStatusChangedPayload,
  MetricUpdatedPayload,
  AlertCreatedPayload,
  AlertUpdatedPayload,
  IncidentCreatedPayload,
  IncidentUpdatedPayload,
  IncidentResolvedPayload
} from '../../core/models/realtime.model';
import { AnalyticsSummary, AvailabilityPoint, LatencyPoint } from '../../core/models/analytics.model';
import { MonitorSummary } from '../../core/models/monitor.model';
import { Alert } from '../../core/models/alert.model';
import { Incident } from '../../core/models/incident.model';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import type { EChartsOption } from 'echarts';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StatusBadgeComponent, ChartComponent],
  template: `
    <div class="space-y-6">
      <!-- Dashboard Top Header & Range Selector -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            Real-time status, availability, and latency across all external endpoints
          </p>
        </div>

        <div class="flex items-center gap-3">
          <select
            [(ngModel)]="selectedRange"
            (ngModelChange)="onRangeChange()"
            class="bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white shadow-sm"
          >
            <option value="1h">Last 1 hour</option>
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>

          <a
            routerLink="/monitors/new"
            class="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800 shadow-sm"
          >
            <svg class="w-4 h-4 me-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
            Add Monitor
          </a>
        </div>
      </div>

      @if (loading()) {
        <div class="p-12 text-center text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <div class="inline-block animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full mb-3"></div>
          <div>Loading operational analytics...</div>
        </div>
      } @else if (summary(); as s) {
        @if (s.totalMonitors === 0) {
          <!-- Empty State: Zero Monitors -->
          <div class="p-12 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <div class="w-16 h-16 mx-auto mb-4 text-primary-500">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
              </svg>
            </div>
            <h3 class="text-xl font-bold text-gray-900 dark:text-white mb-2">No monitors configured yet</h3>
            <p class="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto mb-6">
              External verification requires target endpoints. Add your first HTTP/HTTPS target to start collecting live availability and latency metrics.
            </p>
            <a
              routerLink="/monitors/new"
              class="inline-flex items-center px-5 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800 shadow-md"
            >
              Configure First Monitor
            </a>
          </div>
        } @else {
          <!-- KPI Cards Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <!-- 1. Total Monitors -->
            <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col justify-between">
              <div>
                <span class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total Monitors</span>
                <div class="text-3xl font-bold text-gray-900 dark:text-white mt-1">{{ s.totalMonitors }}</div>
              </div>
              <div class="flex items-center gap-2 mt-4 text-xs font-medium">
                <span class="inline-flex items-center text-green-700 dark:text-green-400">
                  <span class="w-2 h-2 rounded-full bg-green-500 me-1"></span>{{ s.up }} UP
                </span>
                @if (s.degraded > 0) {
                  <span class="inline-flex items-center text-yellow-700 dark:text-yellow-400">
                    <span class="w-2 h-2 rounded-full bg-yellow-500 me-1"></span>{{ s.degraded }} DEG
                  </span>
                }
                @if (s.down > 0) {
                  <span class="inline-flex items-center text-red-700 dark:text-red-400">
                    <span class="w-2 h-2 rounded-full bg-red-500 me-1"></span>{{ s.down }} DOWN
                  </span>
                }
              </div>
            </div>

            <!-- 2. System Uptime -->
            <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col justify-between">
              <div>
                <span class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Availability</span>
                <div class="text-3xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                  {{ s.globalUptimePct }}%
                </div>
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400 mt-4">
                {{ s.checksCount }} checks evaluated in {{ selectedRange }}
              </div>
            </div>

            <!-- 3. Latency -->
            <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col justify-between">
              <div>
                <span class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Average Latency</span>
                <div class="text-3xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                  {{ s.avgLatencyMs !== null ? s.avgLatencyMs + ' ms' : '—' }}
                </div>
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400 mt-4">
                P95: {{ s.p95LatencyMs !== null ? s.p95LatencyMs + ' ms' : '—' }}
              </div>
            </div>

            <!-- 4. Active Incidents -->
            <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col justify-between">
              <div>
                <span class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Active Incidents</span>
                <div class="text-3xl font-bold text-gray-900 dark:text-white mt-1">{{ s.activeIncidents }}</div>
              </div>
              <div class="mt-4">
                <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">
                  Normal Operations
                </span>
              </div>
            </div>
          </div>

          <!-- Charts Grid -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Availability Chart -->
            <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
              <h3 class="text-base font-semibold text-gray-900 dark:text-white mb-3">Availability Trend</h3>
              <div class="h-64">
                @if (availabilityChartOption()) {
                  <app-chart [options]="availabilityChartOption()!" height="256px"></app-chart>
                } @else {
                  <div class="h-full flex items-center justify-center text-xs text-gray-400">No chart data</div>
                }
              </div>
            </div>

            <!-- Latency Chart -->
            <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
              <h3 class="text-base font-semibold text-gray-900 dark:text-white mb-3">Response Time (ms)</h3>
              <div class="h-64">
                @if (latencyChartOption()) {
                  <app-chart [options]="latencyChartOption()!" height="256px"></app-chart>
                } @else {
                  <div class="h-full flex items-center justify-center text-xs text-gray-400">No chart data</div>
                }
              </div>
            </div>
          </div>

          <!-- Row: Recent Alerts & Recent Incidents -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Recent Alerts -->
            <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden p-5 flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between mb-3">
                  <h3 class="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full bg-red-500"></span>
                    Recent Alerts
                  </h3>
                  <a routerLink="/alerts" class="text-xs text-primary-600 hover:underline dark:text-primary-400 font-semibold">View all &rarr;</a>
                </div>
                @if (recentAlerts().length === 0) {
                  <div class="py-6 text-center text-xs text-gray-400">No active or recent alerts</div>
                } @else {
                  <div class="space-y-2">
                    @for (a of recentAlerts(); track a.id) {
                      <div class="p-2.5 rounded-lg bg-gray-50 dark:bg-gray-700/40 text-xs flex items-center justify-between">
                        <div class="truncate mr-2">
                          <span class="font-semibold text-gray-800 dark:text-gray-200">{{ a.monitorName }}:</span>
                          <span class="text-gray-500 ml-1">{{ a.title }}</span>
                        </div>
                        <span
                          [class.bg-red-100]="a.severity === 'CRITICAL'" [class.text-red-800]="a.severity === 'CRITICAL'"
                          [class.bg-amber-100]="a.severity === 'WARNING'" [class.text-amber-800]="a.severity === 'WARNING'"
                          class="px-1.5 py-0.5 rounded text-[10px] font-bold"
                        >
                          {{ a.severity }}
                        </span>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>

            <!-- Recent Incidents -->
            <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden p-5 flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between mb-3">
                  <h3 class="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full bg-amber-500"></span>
                    Recent Incidents
                  </h3>
                  <a routerLink="/incidents" class="text-xs text-primary-600 hover:underline dark:text-primary-400 font-semibold">View all &rarr;</a>
                </div>
                @if (recentIncidents().length === 0) {
                  <div class="py-6 text-center text-xs text-gray-400">All systems operating normally</div>
                } @else {
                  <div class="space-y-2">
                    @for (inc of recentIncidents(); track inc.id) {
                      <div class="p-2.5 rounded-lg bg-gray-50 dark:bg-gray-700/40 text-xs flex items-center justify-between">
                        <div class="truncate mr-2">
                          <span class="font-semibold text-gray-800 dark:text-gray-200">{{ inc.monitorName }}:</span>
                          <span class="text-gray-500 ml-1">{{ inc.title }}</span>
                        </div>
                        <span
                          [class.text-red-600]="inc.status === 'OPEN'"
                          [class.text-blue-600]="inc.status === 'ACKNOWLEDGED'"
                          [class.text-green-600]="inc.status === 'RESOLVED'"
                          class="px-1.5 py-0.5 rounded text-[10px] font-bold"
                        >
                          {{ inc.status }}
                        </span>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          </div>

          <!-- Monitors Status Breakdown -->
          <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
            <div class="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 class="text-base font-semibold text-gray-900 dark:text-white">Monitors Status Breakdown</h3>
              <a routerLink="/monitors" class="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline">
                View all monitors &rarr;
              </a>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                <thead class="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700/50 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                  <tr>
                    <th scope="col" class="px-6 py-3">Monitor</th>
                    <th scope="col" class="px-6 py-3">Status</th>
                    <th scope="col" class="px-6 py-3">Last Latency</th>
                    <th scope="col" class="px-6 py-3">Check Interval</th>
                    <th scope="col" class="px-6 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
                  @for (m of monitors(); track m.id) {
                    <tr class="hover:bg-gray-50 dark:hover:bg-gray-750">
                      <td class="px-6 py-3.5">
                        <a [routerLink]="['/monitors', m.id]" class="font-semibold text-gray-900 dark:text-white hover:text-primary-600 block">
                          {{ m.name }}
                        </a>
                        <span class="text-xs text-gray-400 font-mono block truncate max-w-xs">{{ m.url }}</span>
                      </td>
                      <td class="px-6 py-3.5 whitespace-nowrap">
                        <app-status-badge [status]="m.status"></app-status-badge>
                      </td>
                      <td class="px-6 py-3.5 whitespace-nowrap font-mono text-gray-700 dark:text-gray-300">
                        {{ m.lastLatencyMs !== null ? m.lastLatencyMs + ' ms' : '—' }}
                      </td>
                      <td class="px-6 py-3.5 whitespace-nowrap text-gray-500 dark:text-gray-400">
                        Every {{ m.intervalSeconds }}s
                      </td>
                      <td class="px-6 py-3.5 text-right whitespace-nowrap">
                        <a [routerLink]="['/monitors', m.id]" class="text-xs font-medium text-primary-600 hover:underline">
                          View
                        </a>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      }
    </div>
  `
})
export class DashboardComponent implements OnInit, OnDestroy {
  private analyticsService = inject(AnalyticsService);
  private monitorService = inject(MonitorService);
  private alertService = inject(AlertService);
  private incidentService = inject(IncidentService);
  readonly realtimeService = inject(RealtimeService);

  readonly loading = signal<boolean>(true);
  readonly summary = signal<AnalyticsSummary | null>(null);
  readonly monitors = signal<MonitorSummary[]>([]);
  readonly recentAlerts = signal<Alert[]>([]);
  readonly recentIncidents = signal<Incident[]>([]);
  readonly availabilityChartOption = signal<EChartsOption | null>(null);
  readonly latencyChartOption = signal<EChartsOption | null>(null);

  selectedRange = '24h';
  private subs = new Subscription();
  private softRefreshTimer: any = null;

  ngOnInit(): void {
    this.loadDashboardData();
    this.initRealtimeSubscriptions();
    this.startSoftRefreshTimer();
  }

  private initRealtimeSubscriptions(): void {
    // REST resync after reconnect
    this.subs.add(
      this.realtimeService.resync$.subscribe(() => {
        this.loadDashboardData();
      })
    );

    // Live monitor metrics & status updates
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
          // Refresh summary counters
          this.analyticsService.getSummary(this.selectedRange).subscribe(s => this.summary.set(s));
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

    // Live alert events
    this.subs.add(
      this.realtimeService.alerts$.subscribe(event => {
        if (event.type === 'ALERT_CREATED') {
          this.loadRecentAlertsAndIncidents();
        } else if (event.type === 'ALERT_UPDATED') {
          const payload = event.payload as AlertUpdatedPayload;
          this.recentAlerts.update(alerts =>
            alerts.map(a =>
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
      })
    );

    // Live incident events
    this.subs.add(
      this.realtimeService.incidents$.subscribe(event => {
        this.loadRecentAlertsAndIncidents();
        this.analyticsService.getSummary(this.selectedRange).subscribe(s => this.summary.set(s));
      })
    );
  }

  private startSoftRefreshTimer(): void {
    if (typeof window !== 'undefined') {
      this.softRefreshTimer = setInterval(() => {
        if (this.realtimeService.connectionState() !== 'CONNECTED') {
          this.loadDashboardData();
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

  onRangeChange(): void {
    this.loadDashboardData();
  }

  loadDashboardData(): void {
    this.loading.set(true);

    this.analyticsService.getSummary(this.selectedRange).subscribe({
      next: summaryData => {
        this.summary.set(summaryData);

        if (summaryData.totalMonitors > 0) {
          this.loadCharts();
          this.loadMonitorsList();
          this.loadRecentAlertsAndIncidents();
        } else {
          this.loading.set(false);
        }
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  private loadMonitorsList(): void {
    this.monitorService.getMonitors({ size: 10 }).subscribe({
      next: res => {
        this.monitors.set(res.content);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  private loadRecentAlertsAndIncidents(): void {
    this.alertService.listAlerts({ size: 5 }).subscribe({
      next: res => this.recentAlerts.set(res.content),
      error: () => this.recentAlerts.set([])
    });

    this.incidentService.listIncidents({ size: 5 }).subscribe({
      next: res => this.recentIncidents.set(res.content),
      error: () => this.recentIncidents.set([])
    });
  }

  private loadCharts(): void {
    this.analyticsService.getAvailability(this.selectedRange).subscribe(points => {
      const timestamps = points.map(p => new Date(p.bucketStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      const values = points.map(p => p.availabilityPct);

      this.availabilityChartOption.set({
        tooltip: { trigger: 'axis' },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: timestamps, boundaryGap: false },
        yAxis: { type: 'value', min: 0, max: 100 },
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

    this.analyticsService.getLatency(this.selectedRange).subscribe(points => {
      const timestamps = points.map(p => new Date(p.bucketStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      const avgValues = points.map(p => p.avgMs);
      const p95Values = points.map(p => p.p95Ms);

      this.latencyChartOption.set({
        tooltip: { trigger: 'axis' },
        legend: { data: ['Avg Latency', 'P95 Latency'], top: 0 },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: timestamps, boundaryGap: false },
        yAxis: { type: 'value' },
        series: [
          {
            name: 'Avg Latency',
            type: 'line',
            data: avgValues,
            smooth: true,
            lineStyle: { width: 2, color: '#3B82F6' },
            itemStyle: { color: '#3B82F6' }
          },
          {
            name: 'P95 Latency',
            type: 'line',
            data: p95Values,
            smooth: true,
            lineStyle: { width: 2, color: '#F59E0B' },
            itemStyle: { color: '#F59E0B' }
          }
        ]
      });
    });
  }
}
