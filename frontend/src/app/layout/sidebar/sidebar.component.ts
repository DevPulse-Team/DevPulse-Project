import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NavCountsService } from '../../core/services/nav-counts.service';

type Badge = 'alerts' | 'incidents' | 'notifications';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  badge?: Badge;
  exact?: boolean;
}

/** Fixed rail from lg up; an off-canvas drawer below lg (scrim, Esc closes, focus moves into the drawer). */
@Component({
  selector: 'app-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  template: `
    @if (isOpen) {
      <div class="dp-scrim fixed inset-0 z-40 bg-gray-950/40 lg:hidden" (click)="closeDrawer.emit()" aria-hidden="true"></div>
    }
    <aside
      #drawer
      id="app-sidebar"
      class="dp-drawer fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-gray-200 bg-gray-100/80 dark:border-gray-800 dark:bg-gray-950/60 max-lg:bg-gray-50 max-lg:dark:bg-gray-900"
      [class.is-open]="isOpen"
      aria-label="Primary"
    >
      <a routerLink="/dashboard" class="flex h-16 shrink-0 items-center gap-2.5 px-5" aria-label="DevPulse dashboard">
        <svg class="h-7 w-7" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="8" class="fill-primary-600 dark:fill-primary-500"/>
          <path d="M5 17h6l2.5-6 4 11 3-8 1.5 3H27" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span class="text-[1.0625rem] font-semibold text-gray-900 dark:text-white" style="letter-spacing:-0.02em">DevPulse</span>
      </a>

      <nav class="flex-1 overflow-y-auto px-3 pb-4">
        <ul class="space-y-0.5">
          @for (item of navItems; track item.route) {
            <li>
              <a
                [routerLink]="item.route"
                routerLinkActive="is-active"
                [routerLinkActiveOptions]="{ exact: !!item.exact }"
                class="nav-link group flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-gray-600 hover:bg-gray-200/60 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
              >
                <svg class="h-[18px] w-[18px] shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  @switch (item.icon) {
                    @case ('dashboard') { <path d="M3 10.5 10 4l7 6.5M5 9v7h4v-4h2v4h4V9"/> }
                    @case ('monitors') { <path d="M2.5 10h3l2-5 3.5 10 2-5h4.5"/> }
                    @case ('analytics') { <path d="M3.5 16.5h13M6 13V9M10 13V5M14 13v-3"/> }
                    @case ('alerts') { <path d="M10 3.5 2.8 16h14.4L10 3.5ZM10 8.5v3.2M10 14v.1"/> }
                    @case ('incidents') { <path d="M10 2.8a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4ZM10 6.5V10l2.4 1.6"/> }
                    @case ('notifications') { <path d="M5.2 8.2a4.8 4.8 0 0 1 9.6 0c0 4.3 1.7 5.8 1.7 5.8H3.5s1.7-1.5 1.7-5.8ZM8.3 16.6a1.9 1.9 0 0 0 3.4 0"/> }
                    @case ('settings') { <path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM16 10.9V9.1l-1.8-.4-.5-1.2 1-1.5-1.3-1.3-1.5 1-1.2-.5L10.9 3H9.1l-.4 1.8-1.2.5-1.5-1-1.3 1.3 1 1.5-.5 1.2L3 9.1v1.8l1.8.4.5 1.2-1 1.5 1.3 1.3 1.5-1 1.2.5.4 1.8h1.8l.4-1.8 1.2-.5 1.5 1 1.3-1.3-1-1.5.5-1.2 1.8-.4Z"/> }
                  }
                </svg>
                <span class="flex-1">{{ item.label }}</span>
                @if (item.badge && count(item.badge) > 0) {
                  <span
                    class="tabular min-w-5 rounded-full px-1.5 text-center text-[0.6875rem] font-semibold leading-5"
                    [class]="item.badge === 'notifications' ? 'bg-gray-300/70 text-gray-800 dark:bg-gray-700 dark:text-gray-200' : 'bg-red-600 text-white dark:bg-red-500'"
                    [attr.aria-label]="count(item.badge) + ' ' + badgeLabel(item.badge)"
                  >{{ count(item.badge) > 99 ? '99+' : count(item.badge) }}</span>
                }
              </a>
            </li>
          }
        </ul>
      </nav>
    </aside>
  `,
  styles: [`
    .nav-link.is-active { background: var(--dp-surface); color: var(--color-gray-900); box-shadow: 0 0 0 1px var(--color-gray-200); }
    :host-context(.dark) .nav-link.is-active { color: #fff; box-shadow: 0 0 0 1px var(--color-gray-700); }
    .nav-link.is-active svg { color: var(--color-primary-600); }
    :host-context(.dark) .nav-link.is-active svg { color: var(--color-primary-400); }
    @media (max-width: 1023.98px) {
      .dp-drawer { transform: translateX(-100%); visibility: hidden; box-shadow: none;
        transition: transform 320ms var(--ease-out-soft), visibility 0s linear 320ms; }
      .dp-drawer.is-open { transform: translateX(0); visibility: visible; box-shadow: var(--shadow-xl);
        transition: transform 320ms var(--ease-out-soft), visibility 0s; }
    }
    .dp-scrim { animation: dp-fade 200ms ease-out both; }
    @keyframes dp-fade { from { opacity: 0; } to { opacity: 1; } }
  `]
})
export class SidebarComponent {
  @Input() set isOpen(value: boolean) {
    this.open = value;
    if (value) {
      queueMicrotask(() => this.drawer?.nativeElement.querySelector<HTMLElement>('a')?.focus());
    }
  }
  get isOpen(): boolean {
    return this.open;
  }
  @Output() closeDrawer = new EventEmitter<void>();
  @ViewChild('drawer') drawer?: ElementRef<HTMLElement>;

  private open = false;
  private readonly counts = inject(NavCountsService);

  readonly navItems: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: 'dashboard', exact: true },
    { label: 'Monitors', route: '/monitors', icon: 'monitors' },
    { label: 'Analytics', route: '/analytics', icon: 'analytics' },
    { label: 'Alerts', route: '/alerts', icon: 'alerts', badge: 'alerts' },
    { label: 'Incidents', route: '/incidents', icon: 'incidents', badge: 'incidents' },
    { label: 'Notifications', route: '/notifications', icon: 'notifications', badge: 'notifications' },
    { label: 'Settings', route: '/settings', icon: 'settings' }
  ];

  count(badge: Badge): number {
    switch (badge) {
      case 'alerts': return this.counts.activeAlerts();
      case 'incidents': return this.counts.openIncidents();
      default: return this.counts.unreadNotifications();
    }
  }

  badgeLabel(badge: Badge): string {
    switch (badge) {
      case 'alerts': return 'active alerts';
      case 'incidents': return 'open incidents';
      default: return 'unread notifications';
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) {
      this.closeDrawer.emit();
      // Return focus to the control that opened the drawer.
      document.querySelector<HTMLElement>('[aria-controls="app-sidebar"]')?.focus();
    }
  }
}
