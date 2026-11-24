import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { NotificationService } from '../../core/services/notification.service';
import { NotificationItem } from '../../core/models/notification.model';
import { ToastService } from '../../core/services/toast.service';
import { RealtimeService } from '../../core/services/realtime.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6 max-w-4xl mx-auto">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Notifications</h1>
          <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
            System alerts, incident alerts, and recovery events dispatched to your account.
          </p>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="markAllAsRead()"
            [disabled]="notifications().length === 0"
            class="px-3 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700 disabled:opacity-50"
          >
            Mark all as read
          </button>
        </div>
      </div>

      <!-- Filter toolbar -->
      <div class="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-2">
        <button
          type="button"
          (click)="setFilter(false)"
          [class.border-primary-600]="!unreadOnly()"
          [class.text-primary-600]="!unreadOnly()"
          [class.font-semibold]="!unreadOnly()"
          class="py-1.5 px-3 text-xs font-medium border-b-2 border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400"
        >
          All
        </button>
        <button
          type="button"
          (click)="setFilter(true)"
          [class.border-primary-600]="unreadOnly()"
          [class.text-primary-600]="unreadOnly()"
          [class.font-semibold]="unreadOnly()"
          class="py-1.5 px-3 text-xs font-medium border-b-2 border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 flex items-center gap-1.5"
        >
          Unread
          @if (notificationService.unreadCount() > 0) {
            <span class="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold text-white bg-primary-600 rounded-full">
              {{ notificationService.unreadCount() }}
            </span>
          }
        </button>
      </div>

      <!-- Notifications List -->
      <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700 overflow-hidden">
        @if (isLoading()) {
          <div class="p-8 text-center text-gray-500 dark:text-gray-400">
            <div class="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
            <p class="text-sm">Loading notifications...</p>
          </div>
        } @else if (notifications().length === 0) {
          <div class="p-12 text-center">
            <svg class="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            <h3 class="text-base font-semibold text-gray-900 dark:text-white">No notifications</h3>
            <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
              You're completely caught up. No new alerts or events.
            </p>
          </div>
        } @else {
          @for (notif of notifications(); track notif.id) {
            <div
              (click)="markAsRead(notif)"
              [class.bg-primary-50/30]="!notif.readAt"
              [class.dark:bg-primary-900/10]="!notif.readAt"
              class="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer flex items-start gap-3"
            >
              <!-- Icon -->
              <div class="mt-0.5">
                @switch (notif.type) {
                  @case ('ALERT_CREATED') {
                    <span class="w-8 h-8 rounded-full bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400 flex items-center justify-center text-sm font-bold">
                      !
                    </span>
                  }
                  @case ('INCIDENT_CREATED') {
                    <span class="w-8 h-8 rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400 flex items-center justify-center text-sm font-bold">
                      &#9888;
                    </span>
                  }
                  @case ('INCIDENT_RESOLVED') {
                    <span class="w-8 h-8 rounded-full bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-400 flex items-center justify-center text-sm font-bold">
                      &#10003;
                    </span>
                  }
                  @case ('MONITOR_RECOVERED') {
                    <span class="w-8 h-8 rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400 flex items-center justify-center text-sm font-bold">
                      &#8634;
                    </span>
                  }
                }
              </div>

              <!-- Content -->
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-2">
                  <h4 [class.font-bold]="!notif.readAt" class="text-sm text-gray-900 dark:text-white truncate">
                    {{ notif.title }}
                  </h4>
                  <span class="text-[11px] text-gray-400 dark:text-gray-500 whitespace-nowrap">
                    {{ notif.createdAt | date:'short' }}
                  </span>
                </div>
                <p class="text-xs text-gray-600 dark:text-gray-300 mt-1">
                  {{ notif.message }}
                </p>
                <div class="flex items-center gap-3 mt-2 text-[11px]">
                  @if (notif.monitorId) {
                    <a [routerLink]="['/monitors', notif.monitorId]" class="text-primary-600 hover:underline dark:text-primary-400 font-medium">
                      View Monitor &rarr;
                    </a>
                  }
                  @if (notif.incidentId) {
                    <a routerLink="/incidents" class="text-primary-600 hover:underline dark:text-primary-400 font-medium">
                      View Incident &rarr;
                    </a>
                  }
                  @if (!notif.readAt) {
                    <span class="text-gray-400 dark:text-gray-500 font-medium">Click to mark read</span>
                  }
                </div>
              </div>

              <!-- Unread dot -->
              @if (!notif.readAt) {
                <span class="w-2.5 h-2.5 rounded-full bg-primary-600 mt-2 shrink-0"></span>
              }
            </div>
          }
        }
      </div>
    </div>
  `
})
export class NotificationsComponent implements OnInit, OnDestroy {
  readonly notificationService = inject(NotificationService);
  private readonly toast = inject(ToastService);
  readonly realtimeService = inject(RealtimeService);

  readonly notifications = signal<NotificationItem[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly unreadOnly = signal<boolean>(false);
  private subs = new Subscription();

  ngOnInit(): void {
    this.loadNotifications();

    this.subs.add(
      this.realtimeService.resync$.subscribe(() => {
        this.loadNotifications();
      })
    );

    this.subs.add(
      this.realtimeService.notifications$.subscribe(() => {
        this.loadNotifications();
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  setFilter(unreadOnly: boolean): void {
    this.unreadOnly.set(unreadOnly);
    this.loadNotifications();
  }

  loadNotifications(): void {
    this.isLoading.set(true);
    this.notificationService.getNotifications(this.unreadOnly(), 0, 50).subscribe({
      next: res => {
        this.notifications.set(res.content);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load notifications');
      }
    });
  }

  markAsRead(item: NotificationItem): void {
    if (item.readAt) return;
    this.notificationService.markAsRead(item.id).subscribe({
      next: () => {
        item.readAt = new Date().toISOString();
        this.notifications.update(list => [...list]);
      }
    });
  }

  markAllAsRead(): void {
    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.toast.success('All notifications marked as read');
        this.loadNotifications();
      },
      error: () => this.toast.error('Failed to mark all as read')
    });
  }
}
