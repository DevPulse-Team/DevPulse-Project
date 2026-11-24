import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { IncidentService } from '../../core/services/incident.service';
import { Incident, IncidentDetail } from '../../core/models/incident.model';
import { ToastService } from '../../core/services/toast.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { IncidentUpdatedPayload, IncidentResolvedPayload } from '../../core/models/realtime.model';

@Component({
  selector: 'app-incidents',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Incidents</h1>
          <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Track, investigate, and resolve monitor outages with automated root cause recommendations and event timelines.
          </p>
        </div>
      </div>

      <!-- Filters -->
      <div class="flex flex-wrap items-center gap-3 bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm">
        <div class="flex items-center gap-2">
          <label for="incident-status-filter" class="text-xs font-medium text-gray-700 dark:text-gray-300">Status:</label>
          <select
            id="incident-status-filter"
            (change)="onStatusFilterChange($event)"
            class="bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded-lg focus:ring-primary-500 focus:border-primary-500 p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            <option value="">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </div>
      </div>

      <!-- Incident List -->
      <div class="bg-white dark:bg-gray-800 relative shadow-sm border border-gray-200 dark:border-gray-700 sm:rounded-lg overflow-hidden">
        @if (isLoading()) {
          <div class="p-8 text-center text-gray-500 dark:text-gray-400">
            <div class="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
            <p class="text-sm">Loading incidents...</p>
          </div>
        } @else if (incidents().length === 0) {
          <div class="p-12 text-center">
            <svg class="mx-auto h-12 w-12 text-green-500 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 class="text-base font-semibold text-gray-900 dark:text-white">No incidents reported</h3>
            <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
              There are currently no active or matching incidents for your monitors.
            </p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left text-gray-500 dark:text-gray-400">
              <thead class="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                <tr>
                  <th scope="col" class="px-6 py-3">Incident</th>
                  <th scope="col" class="px-6 py-3">Monitor</th>
                  <th scope="col" class="px-6 py-3">Cause</th>
                  <th scope="col" class="px-6 py-3">Status</th>
                  <th scope="col" class="px-6 py-3">Started</th>
                  <th scope="col" class="px-6 py-3">Duration</th>
                  <th scope="col" class="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
                @for (inc of incidents(); track inc.id) {
                  <tr class="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                    <td class="px-6 py-4 font-medium text-gray-900 dark:text-white">
                      <button (click)="openDetail(inc.id)" class="text-left font-semibold text-primary-600 hover:underline dark:text-primary-400">
                        {{ inc.title }}
                      </button>
                      <div class="text-xs text-gray-500 dark:text-gray-400 truncate max-w-sm mt-0.5">
                        {{ inc.description }}
                      </div>
                    </td>
                    <td class="px-6 py-4 font-medium text-gray-900 dark:text-white">
                      <a [routerLink]="['/monitors', inc.monitorId]" class="hover:underline">
                        {{ inc.monitorName }}
                      </a>
                    </td>
                    <td class="px-6 py-4">
                      <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300">
                        {{ inc.cause }}
                      </span>
                    </td>
                    <td class="px-6 py-4">
                      @switch (inc.status) {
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
                    <td class="px-6 py-4 text-xs text-gray-500 dark:text-gray-400">
                      {{ inc.startedAt | date:'medium' }}
                    </td>
                    <td class="px-6 py-4 text-xs font-mono">
                      {{ formatDuration(inc.durationSeconds) }}
                    </td>
                    <td class="px-6 py-4 text-right">
                      <button
                        (click)="openDetail(inc.id)"
                        class="px-3 py-1.5 text-xs font-medium text-primary-600 bg-primary-50 rounded-lg hover:bg-primary-100 dark:bg-gray-700 dark:text-primary-400 dark:hover:bg-gray-600"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <!-- Incident Detail Modal / Drawer -->
      @if (selectedIncident(); as detail) {
        <div class="fixed inset-0 z-50 overflow-y-auto bg-gray-900/50 backdrop-blur-sm flex justify-center items-start pt-10 px-4 pb-10">
          <div class="relative bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-3xl w-full border border-gray-200 dark:border-gray-700 overflow-hidden">
            <!-- Modal Header -->
            <div class="p-6 border-b border-gray-200 dark:border-gray-700 flex justify-between items-start">
              <div>
                <div class="flex items-center gap-2 mb-1">
                  @if (detail.status === 'OPEN') {
                    <span class="px-2 py-0.5 text-xs font-bold rounded border border-red-500 text-red-600 dark:text-red-400">OPEN</span>
                  } @else if (detail.status === 'ACKNOWLEDGED') {
                    <span class="px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400">ACKNOWLEDGED</span>
                  } @else {
                    <span class="px-2 py-0.5 text-xs font-bold rounded bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400">RESOLVED</span>
                  }
                  <span class="text-xs font-mono bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded">
                    Cause: {{ detail.cause }}
                  </span>
                </div>
                <h2 class="text-xl font-bold text-gray-900 dark:text-white">{{ detail.title }}</h2>
                <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Monitor: <span class="font-semibold text-gray-800 dark:text-gray-200">{{ detail.monitorName }}</span> · Started: {{ detail.startedAt | date:'medium' }}
                </p>
              </div>
              <button (click)="closeDetail()" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>

            <!-- Modal Body -->
            <div class="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              <!-- Actions Banner -->
              <div class="flex items-center justify-between bg-gray-50 dark:bg-gray-700/40 p-4 rounded-lg">
                <div>
                  <span class="text-xs text-gray-500 dark:text-gray-400">Current status</span>
                  <p class="text-sm font-semibold text-gray-900 dark:text-white">{{ detail.status }} ({{ formatDuration(detail.durationSeconds) }})</p>
                </div>
                <div class="flex gap-2">
                  @if (detail.status === 'OPEN') {
                    <button
                      (click)="acknowledgeDetail(detail.id)"
                      class="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
                    >
                      Acknowledge Incident
                    </button>
                  }
                  @if (detail.status !== 'RESOLVED') {
                    <button
                      (click)="resolveDetail(detail.id)"
                      class="px-3 py-1.5 text-xs font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg shadow-sm"
                    >
                      Resolve Incident
                    </button>
                  }
                </div>
              </div>

              <!-- Recommendations Section -->
              @if (detail.recommendations && detail.recommendations.length > 0) {
                <div>
                  <h3 class="text-sm font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                    <svg class="w-4 h-4 text-primary-600" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a8 8 0 100 16 8 8 0 000-16zm1 11H9v-2h2v2zm0-4H9V5h2v4z"/></svg>
                    Actionable Recommendations
                  </h3>
                  <div class="space-y-3">
                    @for (rec of detail.recommendations; track rec.id) {
                      <div class="p-4 rounded-lg border border-primary-100 bg-primary-50/50 dark:border-primary-900/30 dark:bg-primary-900/10">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary-200 text-primary-800 dark:bg-primary-900 dark:text-primary-300">
                            {{ rec.category }}
                          </span>
                          <span class="text-xs font-bold text-gray-900 dark:text-white">{{ rec.title }}</span>
                        </div>
                        <p class="text-xs text-gray-600 dark:text-gray-300 mt-1 leading-relaxed">{{ rec.body }}</p>
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- Timeline Section -->
              <div>
                <h3 class="text-sm font-bold text-gray-900 dark:text-white mb-3">Incident Timeline</h3>
                <div class="relative border-l border-gray-200 dark:border-gray-700 ml-3 space-y-4">
                  @for (event of detail.timeline; track event.id) {
                    <div class="ml-4">
                      <div class="absolute -left-1.5 mt-1.5 w-3 h-3 rounded-full border border-white dark:border-gray-800 bg-primary-600"></div>
                      <time class="text-[10px] font-mono text-gray-400 dark:text-gray-500">{{ event.createdAt | date:'short' }}</time>
                      <h4 class="text-xs font-semibold text-gray-800 dark:text-gray-200 mt-0.5">{{ event.eventType }}</h4>
                      <p class="text-xs text-gray-600 dark:text-gray-400">{{ event.message }}</p>
                    </div>
                  }
                </div>
              </div>

              <!-- Similar Past Incidents -->
              @if (similarIncidents().length > 0) {
                <div>
                  <h3 class="text-sm font-bold text-gray-900 dark:text-white mb-2">Similar Past Incidents (Catalogue)</h3>
                  <div class="space-y-2">
                    @for (sim of similarIncidents(); track sim.id) {
                      <div class="p-3 text-xs bg-gray-50 dark:bg-gray-700/40 rounded border border-gray-200 dark:border-gray-700 flex justify-between items-center">
                        <div>
                          <span class="font-medium text-gray-800 dark:text-gray-200">{{ sim.title }}</span>
                          <span class="text-gray-500 ml-2">({{ sim.startedAt | date:'shortDate' }})</span>
                        </div>
                        <span class="font-mono text-[11px] text-gray-500">Duration: {{ formatDuration(sim.durationSeconds) }}</span>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>

            <!-- Modal Footer -->
            <div class="p-4 bg-gray-50 dark:bg-gray-700/50 border-t border-gray-200 dark:border-gray-700 flex justify-end">
              <button
                (click)="closeDetail()"
                class="px-4 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class IncidentsComponent implements OnInit, OnDestroy {
  private readonly incidentService = inject(IncidentService);
  private readonly toast = inject(ToastService);
  readonly realtimeService = inject(RealtimeService);

  readonly incidents = signal<Incident[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly selectedStatus = signal<string>('');
  readonly selectedIncident = signal<IncidentDetail | null>(null);
  readonly similarIncidents = signal<Incident[]>([]);
  private subs = new Subscription();
  private softRefreshTimer: any = null;

  ngOnInit(): void {
    this.loadIncidents();
    this.initRealtimeSubscriptions();
    this.startSoftRefreshTimer();
  }

  private initRealtimeSubscriptions(): void {
    this.subs.add(
      this.realtimeService.resync$.subscribe(() => {
        this.loadIncidents();
        const cur = this.selectedIncident();
        if (cur) {
          this.openDetail(cur.id);
        }
      })
    );

    this.subs.add(
      this.realtimeService.incidents$.subscribe(event => {
        if (event.type === 'INCIDENT_CREATED') {
          this.loadIncidents();
        } else if (event.type === 'INCIDENT_UPDATED') {
          const payload = event.payload as IncidentUpdatedPayload;
          this.incidents.update(list =>
            list.map(inc =>
              inc.id === payload.incidentId
                ? { ...inc, status: payload.status as any, acknowledgedAt: payload.acknowledgedAt }
                : inc
            )
          );
          const cur = this.selectedIncident();
          if (cur && cur.id === payload.incidentId) {
            this.openDetail(cur.id);
          }
        } else if (event.type === 'INCIDENT_RESOLVED') {
          const payload = event.payload as IncidentResolvedPayload;
          this.incidents.update(list =>
            list.map(inc =>
              inc.id === payload.incidentId
                ? {
                    ...inc,
                    status: 'RESOLVED' as any,
                    resolvedAt: payload.resolvedAt,
                    resolutionType: payload.resolutionType as any,
                    durationSeconds: payload.durationSeconds
                  }
                : inc
            )
          );
          const cur = this.selectedIncident();
          if (cur && cur.id === payload.incidentId) {
            this.openDetail(cur.id);
          }
        }
      })
    );
  }

  private startSoftRefreshTimer(): void {
    if (typeof window !== 'undefined') {
      this.softRefreshTimer = setInterval(() => {
        if (this.realtimeService.connectionState() !== 'CONNECTED') {
          this.loadIncidents();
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

  onStatusFilterChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedStatus.set(value);
    this.loadIncidents();
  }

  loadIncidents(): void {
    this.isLoading.set(true);
    const statuses = this.selectedStatus() ? [this.selectedStatus()] : undefined;

    this.incidentService.listIncidents({
      status: statuses,
      size: 50
    }).subscribe({
      next: res => {
        this.incidents.set(res.content);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load incidents');
      }
    });
  }

  openDetail(id: string): void {
    this.incidentService.getIncident(id).subscribe({
      next: detail => {
        this.selectedIncident.set(detail);
        this.loadSimilar(id);
      },
      error: () => this.toast.error('Failed to load incident details')
    });
  }

  loadSimilar(id: string): void {
    this.incidentService.getSimilarIncidents(id, 5).subscribe({
      next: list => this.similarIncidents.set(list),
      error: () => this.similarIncidents.set([])
    });
  }

  closeDetail(): void {
    this.selectedIncident.set(null);
    this.similarIncidents.set([]);
  }

  acknowledgeDetail(id: string): void {
    this.incidentService.acknowledgeIncident(id).subscribe({
      next: updated => {
        this.selectedIncident.set(updated);
        this.toast.success('Incident acknowledged');
        this.loadIncidents();
      },
      error: () => this.toast.error('Failed to acknowledge incident')
    });
  }

  resolveDetail(id: string): void {
    this.incidentService.resolveIncident(id).subscribe({
      next: updated => {
        this.selectedIncident.set(updated);
        this.toast.success('Incident resolved');
        this.loadIncidents();
      },
      error: () => this.toast.error('Failed to resolve incident')
    });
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
}
