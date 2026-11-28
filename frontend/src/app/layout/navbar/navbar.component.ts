import { ChangeDetectionStrategy, Component, EventEmitter, Output, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ThemeService } from '../../core/services/theme.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { NotificationItem } from '../../core/models/notification.model';
import { DropdownComponent } from '../../shared/components/dropdown/dropdown.component';

/** Translucent top bar: content scrolls underneath it. */
@Component({
  selector: 'app-navbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FormsModule, DatePipe, DropdownComponent],
  template: `
    <header class="dp-chrome sticky top-0 z-30 border-b border-gray-200/80 dark:border-gray-800">
      <div class="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button type="button" class="icon-btn -ml-2 lg:hidden" (click)="toggleSidebar.emit()" aria-controls="app-sidebar" aria-label="Open navigation">
          <svg class="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3.5 6h13M3.5 10h13M3.5 14h13"/></svg>
        </button>

        <form role="search" class="relative max-w-sm flex-1" (submit)="search($event)">
          <label for="global-search" class="sr-only">Search monitors by name or URL</label>
          <svg class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.3 3.3"/></svg>
          <input id="global-search" name="q" type="search" [(ngModel)]="query" autocomplete="off"
                 placeholder="Search monitors" class="input h-9 bg-white/70 pl-9 dark:bg-gray-900/60" />
        </form>

        <div class="ml-auto flex items-center gap-1">
          <span class="mr-1 hidden items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex"
                [class]="liveTone()" role="status" aria-live="polite">
            <span class="signal-dot" [class]="liveDot()" aria-hidden="true"></span>
            {{ liveLabel() }}
          </span>

          <app-dropdown width="22rem" (opened)="loadLatest()">
            <button trigger type="button" class="icon-btn relative" [attr.aria-label]="bellLabel()">
              <svg class="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.2 8.2a4.8 4.8 0 0 1 9.6 0c0 4.3 1.7 5.8 1.7 5.8H3.5s1.7-1.5 1.7-5.8ZM8.3 16.6a1.9 1.9 0 0 0 3.4 0"/></svg>
              @if (notificationService.unreadCount() > 0) {
                <span class="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-gray-50 bg-red-600 dark:border-gray-900" aria-hidden="true"></span>
              }
            </button>
            <div content>
              <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-700">
                <p class="text-sm font-semibold text-gray-900 dark:text-white">Notifications</p>
                <span class="text-xs text-gray-500 dark:text-gray-400">{{ notificationService.unreadCount() }} unread</span>
              </div>
              @if (latest() === null) {
                <div class="space-y-2 p-4"><div class="skeleton h-4 w-3/4"></div><div class="skeleton h-4 w-1/2"></div></div>
              } @else if (latest()!.length === 0) {
                <p class="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">You're all caught up.</p>
              } @else {
                <ul class="max-h-80 divide-y divide-gray-100 overflow-y-auto dark:divide-gray-700">
                  @for (n of latest(); track n.id) {
                    <li>
                      <a [routerLink]="n.incidentId ? ['/incidents', n.incidentId] : (n.monitorId ? ['/monitors', n.monitorId] : ['/notifications'])"
                         class="flex gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/40">
                        <span class="signal-dot mt-1.5" [class]="n.readAt ? 'bg-transparent' : 'bg-primary-500'" aria-hidden="true"></span>
                        <span class="min-w-0">
                          <span class="block truncate text-sm" [class]="n.readAt ? 'text-gray-600 dark:text-gray-300' : 'font-medium text-gray-900 dark:text-white'">{{ n.title }}</span>
                          <time class="text-xs text-gray-500 dark:text-gray-400">{{ n.createdAt | date: 'MMM d, HH:mm' }}</time>
                        </span>
                      </a>
                    </li>
                  }
                </ul>
              }
              <a routerLink="/notifications" class="block border-t border-gray-100 px-4 py-2.5 text-center text-sm font-medium text-primary-700 hover:bg-gray-50 dark:border-gray-700 dark:text-primary-300 dark:hover:bg-gray-700/40">See all notifications</a>
            </div>
          </app-dropdown>

          <button type="button" class="icon-btn" (click)="themeService.toggleTheme()"
                  [attr.aria-label]="themeService.isDarkMode() ? 'Use light theme' : 'Use dark theme'">
            @if (themeService.isDarkMode()) {
              <svg class="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="3.4"/><path d="M10 2.5v1.6M10 15.9v1.6M2.5 10h1.6M15.9 10h1.6M4.7 4.7l1.1 1.1M14.2 14.2l1.1 1.1M4.7 15.3l1.1-1.1M14.2 5.8l1.1-1.1"/></svg>
            } @else {
              <svg class="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M16.2 12.4A6.8 6.8 0 0 1 7.6 3.8a6.8 6.8 0 1 0 8.6 8.6Z"/></svg>
            }
          </button>

          @if (authService.currentUser(); as user) {
            <app-dropdown width="15rem">
              <button trigger type="button" class="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                      [attr.aria-label]="'Account menu for ' + user.displayName">
                {{ initials() }}
              </button>
              <div content>
                <div class="border-b border-gray-100 px-4 py-3 dark:border-gray-700">
                  <p class="truncate text-sm font-medium text-gray-900 dark:text-white">{{ user.displayName }}</p>
                  <p class="truncate text-xs text-gray-500 dark:text-gray-400">{{ user.email }}</p>
                  <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">{{ user.role === 'ADMIN' ? 'Administrator' : 'Member' }}</p>
                </div>
                <a routerLink="/settings" class="block px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-700/40">Settings</a>
                <button type="button" (click)="onLogout()" class="block w-full px-4 py-2.5 text-left text-sm text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-900/20">Log out</button>
              </div>
            </app-dropdown>
          }
        </div>
      </div>
    </header>
  `,
  styles: [`
    .dp-chrome { background: var(--dp-chrome); -webkit-backdrop-filter: blur(16px) saturate(170%); backdrop-filter: blur(16px) saturate(170%); }
  `]
})
export class NavbarComponent {
  @Output() toggleSidebar = new EventEmitter<void>();

  readonly themeService = inject(ThemeService);
  readonly authService = inject(AuthService);
  readonly notificationService = inject(NotificationService);
  private readonly realtimeService = inject(RealtimeService);
  private readonly router = inject(Router);

  query = '';
  readonly latest = signal<NotificationItem[] | null>(null);

  readonly initials = computed(() => {
    const name = this.authService.currentUser()?.displayName ?? '';
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('') || '?';
  });

  readonly liveLabel = computed(() => {
    switch (this.realtimeService.connectionState()) {
      case 'CONNECTED': return 'Live';
      case 'DISCONNECTED': return 'Offline';
      default: return 'Reconnecting';
    }
  });
  readonly liveTone = computed(() => {
    switch (this.realtimeService.connectionState()) {
      case 'CONNECTED': return 'text-green-700 dark:text-green-300';
      case 'DISCONNECTED': return 'text-gray-500 dark:text-gray-400';
      default: return 'text-amber-700 dark:text-amber-300';
    }
  });
  readonly liveDot = computed(() => {
    switch (this.realtimeService.connectionState()) {
      case 'CONNECTED': return 'bg-green-500';
      case 'DISCONNECTED': return 'bg-gray-400';
      default: return 'bg-amber-500';
    }
  });

  readonly bellLabel = computed(() => {
    const count = this.notificationService.unreadCount();
    return count > 0 ? `Notifications, ${count} unread` : 'Notifications';
  });

  search(event: Event): void {
    event.preventDefault();
    const q = this.query.trim();
    this.router.navigate(['/monitors'], { queryParams: q ? { q } : {} });
  }

  loadLatest(): void {
    this.latest.set(null);
    this.notificationService.getNotifications(false, 0, 5).subscribe({
      next: page => this.latest.set(page.content),
      error: () => this.latest.set([])
    });
  }

  onLogout(): void {
    this.authService.logout().subscribe();
  }
}
