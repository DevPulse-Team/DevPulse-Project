import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { merge } from 'rxjs';
import { format, isToday, isYesterday } from 'date-fns';
import { NotificationService } from '../../core/services/notification.service';
import { NotificationItem } from '../../core/models/notification.model';
import { ToastService } from '../../core/services/toast.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { ErrorStateComponent } from '../../shared/components/state/error-state.component';

const PAGE_SIZE = 30;

@Component({
  selector: 'app-notifications',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, PaginationComponent, ErrorStateComponent],
  template: `
    <div class="mx-auto max-w-3xl">
      <header class="page-header">
        <div>
          <h1 class="page-title">Notifications</h1>
          <p class="page-lede">Alerts, incidents and recoveries on your monitors. Email copies follow your notification settings.</p>
        </div>
        <button type="button" class="btn btn-secondary" (click)="markAllAsRead()" [disabled]="notificationService.unreadCount() === 0 || busy()">Mark all as read</button>
      </header>

      <div class="tabs mb-4" role="tablist" aria-label="Notification filter">
        <button type="button" role="tab" class="tab" [class.tab-active]="!unreadOnly()" [attr.aria-selected]="!unreadOnly()" (click)="setFilter(false)">All</button>
        <button type="button" role="tab" class="tab inline-flex items-center gap-2" [class.tab-active]="unreadOnly()" [attr.aria-selected]="unreadOnly()" (click)="setFilter(true)">
          Unread
          @if (notificationService.unreadCount() > 0) {
            <span class="tabular rounded-full bg-gray-200 px-1.5 text-xs leading-5 text-gray-700 dark:bg-gray-700 dark:text-gray-200">{{ notificationService.unreadCount() }}</span>
          }
        </button>
      </div>

      @if (error(); as err) {
        <app-error-state [traceId]="err.traceId" (retry)="load()"></app-error-state>
      } @else if (items() === null) {
        <div class="panel space-y-4 p-5">@for (i of [1,2,3]; track i) { <div class="skeleton h-5 w-full"></div> }</div>
      } @else if (items()!.length === 0) {
        <div class="panel px-5 py-12 text-center">
          <p class="font-medium text-gray-900 dark:text-white">{{ unreadOnly() ? 'Nothing unread' : 'No notifications yet' }}</p>
          <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">You'll be notified here when an alert fires, an incident opens or a monitor recovers.</p>
        </div>
      } @else {
        <div class="space-y-6">
          @for (group of groups(); track group.label) {
            <section [attr.aria-label]="group.label">
              <h2 class="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">{{ group.label }}</h2>
              <ul class="panel divide-y divide-gray-100 overflow-hidden dark:divide-gray-700/60">
                @for (n of group.items; track n.id) {
                  <li class="flex gap-3 px-5 py-4" [class.bg-primary-50/40]="!n.readAt" [class.dark:bg-primary-950/20]="!n.readAt">
                    <span class="signal-dot mt-1.5" [class]="tone(n)" aria-hidden="true"></span>
                    <div class="min-w-0 flex-1">
                      <div class="flex items-baseline justify-between gap-3">
                        <p class="text-sm" [class]="n.readAt ? 'text-gray-700 dark:text-gray-300' : 'font-medium text-gray-900 dark:text-white'">
                          {{ n.title }}@if (!n.readAt) {<span class="sr-only"> (unread)</span>}
                        </p>
                        <time class="tabular shrink-0 text-xs text-gray-500 dark:text-gray-400" [attr.datetime]="n.createdAt">{{ n.createdAt | date: 'HH:mm' }}</time>
                      </div>
                      @if (n.message) { <p class="mt-0.5 text-sm text-gray-600 dark:text-gray-300">{{ n.message }}</p> }
                      <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        @if (n.incidentId) {
                          <a [routerLink]="['/incidents', n.incidentId]" (click)="markAsRead(n)" class="font-medium text-primary-700 hover:underline dark:text-primary-300">Open incident</a>
                        }
                        @if (n.monitorId) {
                          <a [routerLink]="['/monitors', n.monitorId]" (click)="markAsRead(n)" class="font-medium text-primary-700 hover:underline dark:text-primary-300">Open monitor</a>
                        }
                        @if (!n.readAt) {
                          <button type="button" class="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white" (click)="markAsRead(n)">Mark as read</button>
                        }
                      </div>
                    </div>
                  </li>
                }
              </ul>
            </section>
          }
        </div>
        <div class="mt-4"><app-pagination [page]="page()" [size]="pageSize" [total]="total()" (pageChange)="goTo($event)"></app-pagination></div>
      }
    </div>
  `
})
export class NotificationsComponent implements OnInit {
  readonly notificationService = inject(NotificationService);
  private readonly toast = inject(ToastService);
  private readonly realtimeService = inject(RealtimeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly pageSize = PAGE_SIZE;
  readonly items = signal<NotificationItem[] | null>(null);
  readonly error = signal<{ traceId?: string } | null>(null);
  readonly unreadOnly = signal(false);
  readonly page = signal(0);
  readonly total = signal(0);
  readonly busy = signal(false);

  /** Items grouped by calendar day, newest first. */
  readonly groups = computed(() => {
    const groups: { label: string; items: NotificationItem[] }[] = [];
    for (const n of this.items() ?? []) {
      const d = new Date(n.createdAt);
      const label = isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'EEEE, MMMM d');
      const last = groups[groups.length - 1];
      if (last?.label === label) last.items.push(n);
      else groups.push({ label, items: [n] });
    }
    return groups;
  });

  ngOnInit(): void {
    this.load();
    merge(this.realtimeService.resync$, this.realtimeService.notifications$)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.load());
  }

  setFilter(unreadOnly: boolean): void {
    this.unreadOnly.set(unreadOnly);
    this.page.set(0);
    this.items.set(null);
    this.load();
  }

  goTo(page: number): void {
    this.page.set(page);
    this.load();
  }

  load(): void {
    this.error.set(null);
    this.notificationService.getNotifications(this.unreadOnly(), this.page(), PAGE_SIZE).subscribe({
      next: res => {
        this.items.set(res.content);
        this.total.set(res.totalElements);
      },
      error: (err: HttpErrorResponse) => this.error.set({ traceId: err.error?.traceId })
    });
  }

  markAsRead(item: NotificationItem): void {
    if (item.readAt) return;
    this.notificationService.markAsRead(item.id).subscribe({
      next: () => this.items.update(list => (list ?? []).map(n => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n))),
      error: () => undefined
    });
  }

  markAllAsRead(): void {
    this.busy.set(true);
    this.notificationService.markAllAsRead().subscribe({
      next: res => {
        this.busy.set(false);
        this.toast.success(res.updated === 1 ? '1 notification marked as read' : `${res.updated} notifications marked as read`);
        this.notificationService.refreshUnreadCount();
        this.load();
      },
      error: () => this.busy.set(false)
    });
  }

  tone(n: NotificationItem): string {
    switch (n.type) {
      case 'INCIDENT_RESOLVED':
      case 'MONITOR_RECOVERED':
        return 'bg-green-500';
      default:
        return n.severity === 'CRITICAL' ? 'bg-red-500' : 'bg-amber-500';
    }
  }
}
