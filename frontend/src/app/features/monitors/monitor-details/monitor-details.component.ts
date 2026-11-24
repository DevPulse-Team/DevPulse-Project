import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MonitorService } from '../../../core/services/monitor.service';
import { CheckService } from '../../../core/services/check.service';
import { AlertService } from '../../../core/services/alert.service';
import { IncidentService } from '../../../core/services/incident.service';
import { ToastService } from '../../../core/services/toast.service';
import { Monitor } from '../../../core/models/monitor.model';
import { CheckResult, CheckStatus } from '../../../core/models/check.model';
import { AlertRule } from '../../../core/models/alert.model';
import { Incident } from '../../../core/models/incident.model';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';

type DetailsTab = 'overview' | 'history' | 'alert-rules' | 'incidents';

@Component({
  selector: 'app-monitor-details',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StatusBadgeComponent, ModalComponent],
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
                (click)="switchTab('overview')"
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
                (click)="switchTab('history')"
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
                (click)="switchTab('alert-rules')"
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
                (click)="switchTab('incidents')"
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
            <!-- Check History Tab -->
            <div class="space-y-4">
              <!-- Filter Controls -->
              <div class="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                <div class="flex items-center gap-3">
                  <label class="text-sm font-medium text-gray-700 dark:text-gray-300">Status:</label>
                  <select
                    [(ngModel)]="historyStatusFilter"
                    (ngModelChange)="onHistoryFilterChange()"
                    class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="UP">UP</option>
                    <option value="DEGRADED">DEGRADED</option>
                    <option value="DOWN">DOWN</option>
                  </select>
                </div>

                <button
                  (click)="loadChecks()"
                  type="button"
                  class="px-3 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600 flex items-center gap-1.5"
                >
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                  Refresh
                </button>
              </div>

              <!-- History Data Table -->
              @if (historyLoading()) {
                <div class="p-8 text-center text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                  <div class="inline-block animate-spin w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full mb-2"></div>
                  <div>Loading verification history...</div>
                </div>
              } @else if (checks().length === 0) {
                <div class="p-12 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                  <div class="w-12 h-12 mx-auto mb-3 text-gray-400">
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  </div>
                  <h3 class="text-base font-semibold text-gray-900 dark:text-white">No check results recorded</h3>
                  <p class="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto mt-1">
                    The automatic verification engine will record results as checks are scheduled and executed.
                  </p>
                </div>
              } @else {
                <div class="overflow-x-auto bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                  <table class="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                    <thead class="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700/50 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                      <tr>
                        <th scope="col" class="px-6 py-3">Checked At</th>
                        <th scope="col" class="px-6 py-3">Status</th>
                        <th scope="col" class="px-6 py-3">HTTP Code</th>
                        <th scope="col" class="px-6 py-3">Latency</th>
                        <th scope="col" class="px-6 py-3">Details / Error</th>
                        <th scope="col" class="px-6 py-3">Hops</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
                      @for (c of checks(); track c.id) {
                        <tr class="hover:bg-gray-50 dark:hover:bg-gray-750">
                          <td class="px-6 py-3.5 whitespace-nowrap text-xs text-gray-700 dark:text-gray-300">
                            {{ c.checkedAt | date:'medium' }}
                          </td>
                          <td class="px-6 py-3.5 whitespace-nowrap">
                            <app-status-badge [status]="c.status"></app-status-badge>
                          </td>
                          <td class="px-6 py-3.5 whitespace-nowrap font-mono font-medium">
                            {{ c.httpStatus !== null ? c.httpStatus : '—' }}
                          </td>
                          <td class="px-6 py-3.5 whitespace-nowrap font-mono">
                            {{ c.latencyMs !== null ? c.latencyMs + ' ms' : '—' }}
                          </td>
                          <td class="px-6 py-3.5 text-xs text-gray-500 dark:text-gray-400">
                            {{ c.errorMessage || 'OK' }}
                          </td>
                          <td class="px-6 py-3.5 whitespace-nowrap text-xs text-gray-400">
                            {{ c.redirectCount }}
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <!-- Pagination controls -->
                <div class="flex items-center justify-between px-2 text-xs text-gray-500 dark:text-gray-400">
                  <div>Page {{ historyPage() + 1 }} of {{ totalHistoryPages() || 1 }}</div>
                  <div class="flex gap-2">
                    <button
                      [disabled]="historyPage() === 0"
                      (click)="onPageChange(historyPage() - 1)"
                      class="px-3 py-1.5 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-40 dark:bg-gray-800 dark:border-gray-700"
                    >
                      Previous
                    </button>
                    <button
                      [disabled]="historyPage() + 1 >= totalHistoryPages()"
                      (click)="onPageChange(historyPage() + 1)"
                      class="px-3 py-1.5 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-40 dark:bg-gray-800 dark:border-gray-700"
                    >
                      Next
                    </button>
                  </div>
                </div>
              }
            </div>
          }

          @case ('alert-rules') {
            <div class="space-y-4">
              @if (rulesLoading()) {
                <div class="p-8 text-center text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                  <div class="inline-block animate-spin w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full mb-2"></div>
                  <div>Loading alert rules...</div>
                </div>
              } @else if (alertRules().length === 0) {
                <div class="p-12 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                  <h3 class="text-base font-semibold text-gray-900 dark:text-white">No alert rules</h3>
                  <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">No alert rules configured for this monitor.</p>
                </div>
              } @else {
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                  @for (rule of alertRules(); track rule.id) {
                    <div class="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col justify-between">
                      <div>
                        <div class="flex items-center justify-between mb-3">
                          <span class="text-xs font-mono font-bold uppercase text-gray-500 dark:text-gray-400">
                            {{ formatRuleType(rule.ruleType) }}
                          </span>
                          <span
                            [class.bg-red-100]="rule.severity === 'CRITICAL'"
                            [class.text-red-800]="rule.severity === 'CRITICAL'"
                            [class.dark:bg-red-900/40]="rule.severity === 'CRITICAL'"
                            [class.dark:text-red-400]="rule.severity === 'CRITICAL'"
                            [class.bg-amber-100]="rule.severity === 'WARNING'"
                            [class.text-amber-800]="rule.severity === 'WARNING'"
                            [class.dark:bg-amber-900/40]="rule.severity === 'WARNING'"
                            [class.dark:text-amber-400]="rule.severity === 'WARNING'"
                            class="px-2 py-0.5 rounded text-[10px] font-bold"
                          >
                            {{ rule.severity }}
                          </span>
                        </div>

                        <div class="space-y-2 text-xs text-gray-600 dark:text-gray-300">
                          @if (rule.thresholdValue !== undefined && rule.thresholdValue !== null) {
                            <div class="flex justify-between">
                              <span class="text-gray-500">Threshold:</span>
                              <span class="font-mono font-semibold">{{ rule.thresholdValue }} {{ rule.ruleType === 'HIGH_ERROR_RATE' ? '%' : 'ms' }}</span>
                            </div>
                          }
                          @if (rule.windowMinutes) {
                            <div class="flex justify-between">
                              <span class="text-gray-500">Window:</span>
                              <span class="font-mono">{{ rule.windowMinutes }} min</span>
                            </div>
                          }
                          @if (rule.minSamples) {
                            <div class="flex justify-between">
                              <span class="text-gray-500">Min samples:</span>
                              <span class="font-mono">{{ rule.minSamples }}</span>
                            </div>
                          }
                          <div class="flex justify-between">
                            <span class="text-gray-500">Cooldown:</span>
                            <span class="font-mono">{{ rule.cooldownSeconds }} s</span>
                          </div>
                        </div>
                      </div>

                      <div class="mt-4 pt-3 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between">
                        <span class="text-xs text-gray-500">Status</span>
                        <button
                          type="button"
                          (click)="toggleRuleEnabled(rule)"
                          class="px-3 py-1 text-xs font-medium rounded-lg transition-colors"
                          [class.bg-green-100]="rule.enabled"
                          [class.text-green-800]="rule.enabled"
                          [class.dark:bg-green-900/40]="rule.enabled"
                          [class.dark:text-green-400]="rule.enabled"
                          [class.bg-gray-100]="!rule.enabled"
                          [class.text-gray-600]="!rule.enabled"
                          [class.dark:bg-gray-700]="!rule.enabled"
                          [class.dark:text-gray-400]="!rule.enabled"
                        >
                          {{ rule.enabled ? 'Enabled' : 'Disabled' }}
                        </button>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          }

          @case ('incidents') {
            <div class="space-y-4">
              @if (incidentsLoading()) {
                <div class="p-8 text-center text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                  <div class="inline-block animate-spin w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full mb-2"></div>
                  <div>Loading incidents...</div>
                </div>
              } @else if (monitorIncidents().length === 0) {
                <div class="p-12 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                  <div class="w-12 h-12 mx-auto mb-3 text-green-500">
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  </div>
                  <h3 class="text-base font-semibold text-gray-900 dark:text-white">Zero Incidents</h3>
                  <p class="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto mt-1">
                    No active or historical outages recorded for this monitor.
                  </p>
                </div>
              } @else {
                <div class="overflow-x-auto bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                  <table class="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                    <thead class="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700/50 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                      <tr>
                        <th scope="col" class="px-6 py-3">Incident</th>
                        <th scope="col" class="px-6 py-3">Cause</th>
                        <th scope="col" class="px-6 py-3">Status</th>
                        <th scope="col" class="px-6 py-3">Started</th>
                        <th scope="col" class="px-6 py-3">Duration</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
                      @for (inc of monitorIncidents(); track inc.id) {
                        <tr class="hover:bg-gray-50 dark:hover:bg-gray-750">
                          <td class="px-6 py-3.5 font-medium text-gray-900 dark:text-white">
                            <a routerLink="/incidents" class="hover:underline text-primary-600 dark:text-primary-400">
                              {{ inc.title }}
                            </a>
                          </td>
                          <td class="px-6 py-3.5 font-mono text-xs">{{ inc.cause }}</td>
                          <td class="px-6 py-3.5">
                            @if (inc.status === 'OPEN') {
                              <span class="px-2 py-0.5 text-xs font-semibold rounded border border-red-500 text-red-600 dark:text-red-400">OPEN</span>
                            } @else if (inc.status === 'ACKNOWLEDGED') {
                              <span class="px-2 py-0.5 text-xs font-semibold rounded bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400">ACKNOWLEDGED</span>
                            } @else {
                              <span class="px-2 py-0.5 text-xs font-semibold rounded bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400">RESOLVED</span>
                            }
                          </td>
                          <td class="px-6 py-3.5 text-xs">{{ inc.startedAt | date:'medium' }}</td>
                          <td class="px-6 py-3.5 text-xs font-mono">{{ formatDuration(inc.durationSeconds) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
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
  private checkService = inject(CheckService);
  private alertService = inject(AlertService);
  private incidentService = inject(IncidentService);
  private toastService = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly monitor = signal<Monitor | null>(null);
  readonly loading = signal<boolean>(true);
  readonly activeTab = signal<DetailsTab>('overview');
  readonly isDeleteModalOpen = signal<boolean>(false);

  // History tab state
  readonly checks = signal<CheckResult[]>([]);
  readonly historyLoading = signal<boolean>(false);
  readonly historyPage = signal<number>(0);
  readonly totalHistoryPages = signal<number>(0);
  historyStatusFilter: '' | CheckStatus = '';

  // Alert Rules tab state
  readonly alertRules = signal<AlertRule[]>([]);
  readonly rulesLoading = signal<boolean>(false);

  // Incidents tab state
  readonly monitorIncidents = signal<Incident[]>([]);
  readonly incidentsLoading = signal<boolean>(false);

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

  switchTab(tab: DetailsTab): void {
    this.activeTab.set(tab);
    if (tab === 'history') {
      this.loadChecks();
    } else if (tab === 'alert-rules') {
      this.loadAlertRules();
    } else if (tab === 'incidents') {
      this.loadMonitorIncidents();
    }
  }

  loadAlertRules(): void {
    this.rulesLoading.set(true);
    this.alertService.getAlertRules(this.monitorId).subscribe({
      next: rules => {
        this.alertRules.set(rules);
        this.rulesLoading.set(false);
      },
      error: () => {
        this.rulesLoading.set(false);
      }
    });
  }

  toggleRuleEnabled(rule: AlertRule): void {
    const updatedEnabled = !rule.enabled;
    this.alertService.updateAlertRule(this.monitorId, rule.id, {
      thresholdValue: rule.thresholdValue,
      windowMinutes: rule.windowMinutes,
      minSamples: rule.minSamples,
      severity: rule.severity,
      cooldownSeconds: rule.cooldownSeconds,
      enabled: updatedEnabled
    }).subscribe({
      next: updated => {
        rule.enabled = updated.enabled;
        this.toastService.success(`Rule "${this.formatRuleType(rule.ruleType)}" ${rule.enabled ? 'enabled' : 'disabled'}`);
      },
      error: () => this.toastService.error('Failed to update rule')
    });
  }

  loadMonitorIncidents(): void {
    this.incidentsLoading.set(true);
    this.incidentService.listIncidents({
      monitorId: this.monitorId,
      size: 50
    }).subscribe({
      next: res => {
        this.monitorIncidents.set(res.content);
        this.incidentsLoading.set(false);
      },
      error: () => {
        this.incidentsLoading.set(false);
      }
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

  formatDuration(seconds?: number | null): string {
    if (!seconds && seconds !== 0) return 'Ongoing';
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins < 60) return `${mins}m ${secs}s`;
    const hours = Math.floor(mins / 60);
    return `${hours}h ${mins % 60}m`;
  }

  loadChecks(): void {
    this.historyLoading.set(true);
    this.checkService.getChecks(this.monitorId, {
      status: this.historyStatusFilter ? this.historyStatusFilter : undefined,
      page: this.historyPage(),
      size: 20
    }).subscribe({
      next: res => {
        this.checks.set(res.content);
        this.totalHistoryPages.set(res.totalPages);
        this.historyLoading.set(false);
      },
      error: () => {
        this.historyLoading.set(false);
      }
    });
  }

  onHistoryFilterChange(): void {
    this.historyPage.set(0);
    this.loadChecks();
  }

  onPageChange(page: number): void {
    this.historyPage.set(page);
    this.loadChecks();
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
