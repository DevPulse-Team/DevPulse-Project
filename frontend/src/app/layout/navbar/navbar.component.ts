import { Component, EventEmitter, OnInit, OnDestroy, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ThemeService } from '../../core/services/theme.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { RealtimeService } from '../../core/services/realtime.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <nav class="fixed top-0 z-40 w-full bg-white border-b border-gray-200 dark:bg-gray-800 dark:border-gray-700">
      <div class="px-3 py-3 lg:px-5 lg:pl-3">
        <div class="flex items-center justify-between">
          <div class="flex items-center justify-start">
            <button
              (click)="toggleSidebar.emit()"
              type="button"
              class="inline-flex items-center p-2 text-sm text-gray-500 rounded-lg sm:hidden hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-200 dark:text-gray-400 dark:hover:bg-gray-700 dark:focus:ring-gray-600"
            >
              <span class="sr-only">Toggle sidebar</span>
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 15a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clip-rule="evenodd"/>
              </svg>
            </button>
            <a routerLink="/" class="flex ms-2 md:me-24 items-center gap-2">
              <div class="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
                D
              </div>
              <span class="self-center text-xl font-bold sm:text-2xl whitespace-nowrap text-gray-900 dark:text-white tracking-tight">
                Dev<span class="text-primary-600 dark:text-primary-500">Pulse</span>
              </span>
            </a>
          </div>

          <div class="flex items-center gap-2 sm:gap-3">
            <!-- Realtime Connection Status Indicator -->
            <div class="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border transition-colors"
                 [ngClass]="{
                   'bg-green-50 border-green-200 text-green-700 dark:bg-green-950/40 dark:border-green-800 dark:text-green-300': realtimeService.connectionState() === 'CONNECTED',
                   'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300': realtimeService.connectionState() === 'CONNECTING' || realtimeService.connectionState() === 'RECONNECTING',
                   'bg-gray-100 border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400': realtimeService.connectionState() === 'DISCONNECTED'
                 }">
              <span class="w-2 h-2 rounded-full"
                    [ngClass]="{
                      'bg-green-500 animate-pulse': realtimeService.connectionState() === 'CONNECTED',
                      'bg-amber-500 animate-ping': realtimeService.connectionState() === 'CONNECTING' || realtimeService.connectionState() === 'RECONNECTING',
                      'bg-gray-400': realtimeService.connectionState() === 'DISCONNECTED'
                    }"></span>
              <span class="hidden sm:inline">
                {{ realtimeService.connectionState() === 'CONNECTED' ? 'Live' : (realtimeService.connectionState() === 'DISCONNECTED' ? 'Offline' : 'Reconnecting') }}
              </span>
            </div>

            <!-- Notification Bell -->
            <a
              routerLink="/notifications"
              class="relative text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-4 focus:ring-gray-200 dark:focus:ring-gray-700 rounded-lg text-sm p-2.5 transition-colors"
              aria-label="Notifications"
            >
              <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z"/>
              </svg>
              @if (notificationService.unreadCount() > 0) {
                <span class="absolute top-1.5 right-1.5 inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold leading-none text-white bg-red-600 rounded-full">
                  {{ notificationService.unreadCount() }}
                </span>
              }
            </a>

            <!-- Theme toggle button -->
            <button
              (click)="themeService.toggleTheme()"
              type="button"
              class="text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-4 focus:ring-gray-200 dark:focus:ring-gray-700 rounded-lg text-sm p-2.5"
              [attr.aria-label]="themeService.isDarkMode() ? 'Switch to light theme' : 'Switch to dark theme'"
            >
              @if (themeService.isDarkMode()) {
                <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" fill-rule="evenodd" clip-rule="evenodd"/>
                </svg>
              } @else {
                <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"/>
                </svg>
              }
            </button>

            <!-- User Info & Logout -->
            @if (authService.currentUser(); as user) {
              <div class="flex items-center gap-2 pl-2 border-l border-gray-200 dark:border-gray-700">
                <div class="hidden md:flex flex-col text-right">
                  <span class="text-xs font-semibold text-gray-800 dark:text-gray-200">{{ user.displayName }}</span>
                  <span class="text-[10px] text-gray-500 dark:text-gray-400 capitalize">{{ user.role.toLowerCase() }}</span>
                </div>
                <button
                  (click)="onLogout()"
                  type="button"
                  title="Log out"
                  class="p-2 text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                  </svg>
                </button>
              </div>
            }
          </div>
        </div>
      </div>
    </nav>
  `
})
export class NavbarComponent implements OnInit, OnDestroy {
  @Output() toggleSidebar = new EventEmitter<void>();
  readonly themeService = inject(ThemeService);
  readonly authService = inject(AuthService);
  readonly notificationService = inject(NotificationService);
  readonly realtimeService = inject(RealtimeService);

  private subs = new Subscription();

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.notificationService.refreshUnreadCount();
    }

    this.subs.add(
      this.realtimeService.notifications$.subscribe(() => {
        this.notificationService.refreshUnreadCount();
      })
    );

    this.subs.add(
      this.realtimeService.resync$.subscribe(() => {
        this.notificationService.refreshUnreadCount();
      })
    );
  }

  onLogout(): void {
    this.authService.logout().subscribe();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
