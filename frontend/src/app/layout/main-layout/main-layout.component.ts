import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { NavbarComponent } from '../navbar/navbar.component';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { NavCountsService } from '../../core/services/nav-counts.service';
import { SettingsService } from '../../core/services/settings.service';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, NavbarComponent, SidebarComponent],
  template: `
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[70] btn btn-primary">Skip to content</a>
    <app-sidebar [isOpen]="drawerOpen()" (closeDrawer)="drawerOpen.set(false)"></app-sidebar>

    <div class="flex min-h-screen flex-col lg:pl-60">
      <app-navbar (toggleSidebar)="drawerOpen.set(!drawerOpen())"></app-navbar>
      <main id="main" tabindex="-1" class="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-10 pt-6 outline-none sm:px-6 lg:px-8">
        <router-outlet></router-outlet>
      </main>
      <footer class="mx-auto w-full max-w-[1400px] px-4 pb-6 text-xs text-gray-500 sm:px-6 lg:px-8 dark:text-gray-400">
        DevPulse monitors your endpoints from outside, the way your users reach them.
      </footer>
    </div>
  `
})
export class MainLayoutComponent implements OnInit {
  readonly drawerOpen = signal(false);

  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly navCounts = inject(NavCountsService);
  private readonly settingsService = inject(SettingsService);
  private readonly themeService = inject(ThemeService);

  ngOnInit(): void {
    this.navCounts.track(this.destroyRef);
    this.settingsService.getUserSettings().subscribe({
      next: settings => this.themeService.applyServerTheme(settings.general.theme),
      error: () => undefined
    });
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.drawerOpen.set(false));
  }
}
