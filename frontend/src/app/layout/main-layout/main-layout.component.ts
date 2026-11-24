import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from '../navbar/navbar.component';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { ToastContainerComponent } from '../../shared/components/toast-container/toast-container.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, NavbarComponent, SidebarComponent, ToastContainerComponent],
  template: `
    <div class="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
      <app-navbar (toggleSidebar)="toggleSidebar()"></app-navbar>
      <app-sidebar [isOpen]="isSidebarOpen"></app-sidebar>

      <div class="p-4 sm:ml-64 pt-20 min-h-screen flex flex-col justify-between">
        <main class="flex-1">
          <router-outlet></router-outlet>
        </main>

        <footer class="mt-8 pt-4 border-t border-gray-200 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400 text-center">
          DevPulse &copy; 2026 &middot; External API &amp; Application Monitoring Platform
        </footer>
      </div>

      <app-toast-container></app-toast-container>
    </div>
  `
})
export class MainLayoutComponent {
  isSidebarOpen = false;

  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }
}
