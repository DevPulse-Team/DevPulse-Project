import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { IncidentService } from '../../core/services/incident.service';
import { Incident, IncidentDetail, IncidentStatus } from '../../core/models/incident.model';
import { ToastService } from '../../core/services/toast.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { IncidentResolvedPayload, IncidentUpdatedPayload } from '../../core/models/realtime.model';
import { LifecycleBadgeComponent, SeverityBadgeComponent } from '../../shared/components/badges/badges.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { ErrorStateComponent } from '../../shared/components/state/error-state.component';
import { formatAgo } from '../../shared/utils/format';

const PAGE_SIZE = 20;

const CAUSES: Record<string, string> = {
  HTTP_500: 'Server error (500)',
  HTTP_503: 'Service unavailable (503)',
  HTTP_ERROR: 'Unexpected HTTP status',
  TIMEOUT: 'Timeout',
  CONNECTION_ERROR: 'Connection failed',
  KEYWORD_MISSING: 'Expected text missing',
  BLOCKED_TARGET: 'Target blocked',
  HIGH_LATENCY: 'Slow responses',
  HIGH_ERROR_RATE: 'High error rate'
};

const EVENTS: Record<string, string> = {
  CREATED: 'Incident opened',
  ALERT_ATTACHED: 'Alert linked',
  ACKNOWLEDGED: 'Acknowledged',
  RESOLVED: 'Resolved',
  RECOMMENDATION_ATTACHED: 'Recommendation added'
};

@Component({
  selector: 'app-incidents',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, LifecycleBadgeComponent, SeverityBadgeComponent, PaginationComponent, ErrorStateComponent],
  template: `
    <header class="page-header">
      <div>
        <h1 class="page-title">Incidents</h1>
        <p class="page-lede">An incident groups the alerts of one outage, with its timeline and suggested next steps. It resolves itself when the monitor recovers.</p>
      </div>
    </header>

    <div class="mb-4 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Filter by state">
      @for (f of statusFilters; track f.value) {
        <button type="button" role="radio" [attr.aria-checked]="status() === f.value" (click)="setStatus(f.value)"
                class="h-8 rounded-full px-3 text-[0.8125rem] font-medium ring-1 ring-inset"
                [class]="status() === f.value ? 'bg-gray-900 text-white ring-gray-900 dark:bg-white dark:text-gray-900 dark:ring-white' : 'text-gray-600 ring-gray-300 hover:bg-gray-100 dark:text-gray-300 dark:ring-gray-600 dark:hover:bg-gray-700'">
          {{ f.label }}
        </button>
      }
    </div>

    <section class="panel overflow-hidden">
      @if (error(); as err) {
        <div class="p-5"><app-error-state [traceId]="err.traceId" (retry)="load()"></app-error-state></div>
      } @else if (incidents() === null) {
        <div class="space-y-4 p-5">@for (i of [1,2,3]; track i) { <div class="skeleton h-5 w-full"></div> }</div>
      } @else if (incidents()!.length === 0) {
        <div class="px-5 py-12 text-center">
          <p class="font-medium text-gray-900 dark:text-white">{{ status() ? 'No incidents in this state' : 'No incidents' }}</p>
          <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">An incident opens automatically when a monitor goes down or breaks a rule.</p>
        </div>
      } @else {
        <div class="overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr><th scope="col">Incident</th><th scope="col">Cause</th><th scope="col">State</th><th scope="col" class="text-right">Started</th><th scope="col" class="text-right">Duration</th></tr>
            </thead>
            <tbody>
              @for (inc of incidents(); track inc.id) {
                <tr class="cursor-pointer" [class.bg-primary-50/60]="selected()?.id === inc.id" (click)="open(inc.id)">
                  <td class="max-w-[26rem]">
                    <a [routerLink]="['/incidents', inc.id]" (click)="$event.stopPropagation()" class="block truncate font-medium text-gray-900 hover:text-primary-700 dark:text-white dark:hover:text-primary-300">{{ inc.title }}</a>
                    <span class="block truncate text-xs text-gray-500 dark:text-gray-400">{{ inc.monitorName }}</span>
                  </td>
                  <td class="whitespace-nowrap">{{ cause(inc.cause) }}</td>
                  <td class="whitespace-nowrap"><app-lifecycle-badge [status]="inc.status"></app-lifecycle-badge></td>
                  <td class="whitespace-nowrap text-right text-gray-500 dark:text-gray-400"><time [attr.datetime]="inc.startedAt" [title]="inc.startedAt | date: 'medium'">{{ formatAgo(inc.startedAt) }}</time></td>
                  <td class="text-right">{{ formatDuration(inc.durationSeconds) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [page]="page()" [size]="pageSize" [total]="total()" (pageChange)="goTo($event)"></app-pagination>
      }
    </section>

    @if (selected(); as d) {
      <div class="dp-scrim fixed inset-0 z-40 bg-gray-950/30" (click)="close()" aria-hidden="true"></div>
      <aside #sheet class="dp-sheet fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-gray-200 bg-white shadow-xl outline-none dark:border-gray-700 dark:bg-gray-800"
             role="dialog" aria-modal="true" aria-labelledby="incident-title" tabindex="-1">
        <div class="flex items-start justify-between gap-4 border-b border-gray-100 px-6 py-5 dark:border-gray-700">
          <div class="min-w-0">
            <div class="mb-2 flex flex-wrap items-center gap-3"><app-lifecycle-badge [status]="d.status"></app-lifecycle-badge><app-severity-badge [severity]="d.severity"></app-severity-badge></div>
            <h2 id="incident-title" class="text-xl font-semibold text-gray-900 dark:text-white">{{ d.title }}</h2>
            <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
              <a [routerLink]="['/monitors', d.monitorId]" class="hover:text-primary-700 hover:underline dark:hover:text-primary-300">{{ d.monitorName }}</a>,
              {{ cause(d.cause).toLowerCase() }}, started {{ d.startedAt | date: 'MMM d, HH:mm' }}
              @if (d.status === 'RESOLVED') { , lasted {{ formatDuration(d.durationSeconds) }} }
            </p>
          </div>
          <button type="button" class="icon-btn -mr-2 shrink-0" (click)="close()" aria-label="Close incident">
            <svg class="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>
          </button>
        </div>

        <div class="flex-1 space-y-8 overflow-y-auto px-6 py-6">
          @if (d.status !== 'RESOLVED') {
            <div class="flex flex-wrap gap-2">
              @if (d.status === 'OPEN') {
                <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="acknowledge(d.id)">Acknowledge</button>
              }
              <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="resolve(d.id)">Mark resolved</button>
            </div>
          }

          @if (d.description) { <p class="text-sm text-gray-700 dark:text-gray-300">{{ d.description }}</p> }

          @if (d.recommendations.length > 0) {
            <section aria-labelledby="rec-title">
              <h3 id="rec-title" class="text-sm font-semibold text-gray-900 dark:text-white">What to check</h3>
              <ol class="mt-3 space-y-3">
                @for (rec of d.recommendations; track rec.id; let i = $index) {
                  <li class="flex gap-3 rounded-lg border border-gray-200 p-4 dark:border-gray-700">
                    <span class="tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">{{ i + 1 }}</span>
                    <div>
                      <p class="text-sm font-medium text-gray-900 dark:text-white">{{ rec.title }}</p>
                      <p class="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{{ rec.body }}</p>
                    </div>
                  </li>
                }
              </ol>
            </section>
          }

          <section aria-labelledby="timeline-title">
            <h3 id="timeline-title" class="text-sm font-semibold text-gray-900 dark:text-white">Timeline</h3>
            <ol class="relative mt-3 ml-1.5 border-l border-gray-200 dark:border-gray-700">
              @for (e of d.timeline; track e.id) {
                <li class="relative mb-5 pl-5 last:mb-0">
                  <span class="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-gray-800" [class]="eventDot(e.eventType)" aria-hidden="true"></span>
                  <p class="text-sm font-medium text-gray-900 dark:text-white">{{ eventLabel(e.eventType) }}</p>
                  @if (e.message) { <p class="text-sm text-gray-600 dark:text-gray-300">{{ e.message }}</p> }
                  <time class="text-xs text-gray-500 dark:text-gray-400" [attr.datetime]="e.createdAt">{{ e.createdAt | date: 'MMM d, HH:mm:ss' }}</time>
                </li>
              }
            </ol>
          </section>

          @if (d.alerts.length > 0) {
            <section aria-labelledby="alerts-title">
              <h3 id="alerts-title" class="text-sm font-semibold text-gray-900 dark:text-white">Linked alerts</h3>
              <ul class="mt-3 divide-y divide-gray-100 rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
                @for (a of d.alerts; track a.id) {
                  <li class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span class="min-w-0 truncate text-gray-800 dark:text-gray-200">{{ a.title }}</span>
                    <app-lifecycle-badge [status]="a.status"></app-lifecycle-badge>
                  </li>
                }
              </ul>
            </section>
          }

          @if (similar().length > 0) {
            <section aria-labelledby="similar-title">
              <h3 id="similar-title" class="text-sm font-semibold text-gray-900 dark:text-white">Earlier incidents with the same cause</h3>
              <ul class="mt-3 space-y-2">
                @for (s of similar(); track s.id) {
                  <li>
                    <a [routerLink]="['/incidents', s.id]" class="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700/40">
                      <span class="min-w-0 truncate text-gray-800 dark:text-gray-200">{{ s.title }}</span>
                      <span class="tabular shrink-0 text-gray-500 dark:text-gray-400">{{ s.startedAt | date: 'MMM d' }}, {{ formatDuration(s.durationSeconds) }}</span>
                    </a>
                  </li>
                }
              </ul>
            </section>
          }
        </div>
      </aside>
    }
  `,
  styles: [`
    .dp-scrim { animation: dp-fade 200ms ease-out both; }
    .dp-sheet { animation: dp-sheet-in 320ms var(--ease-out-soft) both; }
    @keyframes dp-fade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes dp-sheet-in { from { transform: translateX(100%); } to { transform: none; } }
  `]
})
export class IncidentsComponent implements OnInit, OnDestroy {
  /** Present on /incidents/:id (router input binding). */
  readonly id = input<string | undefined>();

  private readonly incidentService = inject(IncidentService);
  private readonly toast = inject(ToastService);
  private readonly realtimeService = inject(RealtimeService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  @ViewChild('sheet') sheet?: ElementRef<HTMLElement>;

  readonly formatAgo = formatAgo;
  readonly pageSize = PAGE_SIZE;
  readonly statusFilters: { value: '' | IncidentStatus; label: string }[] = [
    { value: '', label: 'All' }, { value: 'OPEN', label: 'Open' }, { value: 'ACKNOWLEDGED', label: 'Acknowledged' }, { value: 'RESOLVED', label: 'Resolved' }
  ];

  readonly incidents = signal<Incident[] | null>(null);
  readonly error = signal<{ traceId?: string } | null>(null);
  readonly status = signal<'' | IncidentStatus>('');
  readonly page = signal(0);
  readonly total = signal(0);
  readonly selected = signal<IncidentDetail | null>(null);
  readonly similar = signal<Incident[]>([]);
  readonly busy = signal(false);

  private softRefreshTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Opening /incidents/:id shows that incident's sheet; returning to /incidents closes it.
    effect(() => {
      const id = this.id();
      untracked(() => (id ? this.fetchDetail(id) : this.selected.set(null)));
    });
  }

  ngOnInit(): void {
    this.load();
    this.realtimeService.resync$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.load();
      const cur = this.selected();
      if (cur) this.fetchDetail(cur.id);
    });
    this.realtimeService.incidents$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      if (event.type === 'INCIDENT_CREATED') {
        this.load();
        return;
      }
      const p = event.payload as IncidentUpdatedPayload | IncidentResolvedPayload;
      this.incidents.update(list => (list ?? []).map(inc => {
        if (inc.id !== p.incidentId) return inc;
        return event.type === 'INCIDENT_RESOLVED'
          ? { ...inc, status: 'RESOLVED' as IncidentStatus, durationSeconds: (p as IncidentResolvedPayload).durationSeconds }
          : { ...inc, status: (p as IncidentUpdatedPayload).status as IncidentStatus };
      }));
      if (this.selected()?.id === p.incidentId) this.fetchDetail(p.incidentId);
    });
    this.softRefreshTimer = setInterval(() => {
      if (this.realtimeService.connectionState() !== 'CONNECTED') this.load();
    }, 60000);
  }

  ngOnDestroy(): void {
    if (this.softRefreshTimer) clearInterval(this.softRefreshTimer);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.selected()) this.close();
  }

  setStatus(value: '' | IncidentStatus): void {
    this.status.set(value);
    this.page.set(0);
    this.load();
  }

  goTo(page: number): void {
    this.page.set(page);
    this.load();
  }

  load(): void {
    this.error.set(null);
    this.incidentService.listIncidents({ status: this.status() ? [this.status()] : undefined, page: this.page(), size: PAGE_SIZE }).subscribe({
      next: res => {
        this.incidents.set(res.content);
        this.total.set(res.totalElements);
      },
      error: (err: HttpErrorResponse) => this.error.set({ traceId: err.error?.traceId })
    });
  }

  open(id: string): void {
    this.router.navigate(['/incidents', id]);
  }

  close(): void {
    this.router.navigate(['/incidents']);
  }

  acknowledge(id: string): void {
    this.busy.set(true);
    this.incidentService.acknowledgeIncident(id).subscribe({
      next: updated => {
        this.busy.set(false);
        this.selected.set(updated);
        this.toast.success('Incident acknowledged');
        this.load();
      },
      error: () => this.busy.set(false)
    });
  }

  resolve(id: string): void {
    this.busy.set(true);
    this.incidentService.resolveIncident(id).subscribe({
      next: updated => {
        this.busy.set(false);
        this.selected.set(updated);
        this.toast.success('Incident resolved');
        this.load();
      },
      error: () => this.busy.set(false)
    });
  }

  cause(value: string): string {
    return CAUSES[value] ?? value;
  }

  eventLabel(type: string): string {
    return EVENTS[type] ?? type;
  }

  eventDot(type: string): string {
    switch (type) {
      case 'CREATED': return 'bg-red-500';
      case 'RESOLVED': return 'bg-green-500';
      case 'ACKNOWLEDGED': return 'bg-primary-500';
      default: return 'bg-gray-400';
    }
  }

  formatDuration(seconds?: number | null): string {
    if (seconds === null || seconds === undefined) return 'Ongoing';
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    if (mins < 60) return `${mins}m ${seconds % 60}s`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }

  private fetchDetail(id: string): void {
    this.incidentService.getIncident(id).subscribe({
      next: detail => {
        this.selected.set(detail);
        queueMicrotask(() => this.sheet?.nativeElement.focus());
        this.incidentService.getSimilarIncidents(id, 5).subscribe({ next: list => this.similar.set(list), error: () => this.similar.set([]) });
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) this.router.navigate(['/404'], { skipLocationChange: true });
      }
    });
  }
}
