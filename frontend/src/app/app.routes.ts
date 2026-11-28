import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { roleGuard } from './core/guards/role.guard';

const statusPage = () => import('./features/errors/status-page.component').then(m => m.StatusPageComponent);

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in · DevPulse',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
    canActivate: [guestGuard]
  },
  {
    path: 'register',
    title: 'Accept invitation · DevPulse',
    loadComponent: () => import('./features/auth/accept-invitation/accept-invitation.component').then(m => m.AcceptInvitationComponent),
    canActivate: [guestGuard]
  },
  // Links generated before the route followed the spec keep working.
  { path: 'accept-invitation', redirectTo: 'register' },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        title: 'Dashboard · DevPulse',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'monitors',
        title: 'Monitors · DevPulse',
        loadComponent: () => import('./features/monitors/monitor-list/monitor-list.component').then(m => m.MonitorListComponent)
      },
      {
        path: 'monitors/new',
        title: 'Add monitor · DevPulse',
        loadComponent: () => import('./features/monitors/monitor-form/monitor-form.component').then(m => m.MonitorFormComponent)
      },
      {
        path: 'monitors/:id',
        title: 'Monitor · DevPulse',
        loadComponent: () => import('./features/monitors/monitor-details/monitor-details.component').then(m => m.MonitorDetailsComponent)
      },
      {
        path: 'monitors/:id/edit',
        title: 'Edit monitor · DevPulse',
        loadComponent: () => import('./features/monitors/monitor-form/monitor-form.component').then(m => m.MonitorFormComponent)
      },
      {
        path: 'analytics',
        title: 'Analytics · DevPulse',
        loadComponent: () => import('./features/analytics/analytics.component').then(m => m.AnalyticsComponent)
      },
      {
        path: 'alerts',
        title: 'Alerts · DevPulse',
        loadComponent: () => import('./features/alerts/alerts.component').then(m => m.AlertsComponent)
      },
      {
        path: 'incidents',
        title: 'Incidents · DevPulse',
        loadComponent: () => import('./features/incidents/incidents.component').then(m => m.IncidentsComponent)
      },
      {
        path: 'incidents/:id',
        title: 'Incident · DevPulse',
        loadComponent: () => import('./features/incidents/incidents.component').then(m => m.IncidentsComponent)
      },
      {
        path: 'notifications',
        title: 'Notifications · DevPulse',
        loadComponent: () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent)
      },
      {
        path: 'settings',
        title: 'Settings · DevPulse',
        loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent)
      },
      {
        path: 'settings/users',
        title: 'Users and roles · DevPulse',
        loadComponent: () => import('./features/settings/users-admin/users-admin.component').then(m => m.UsersAdminComponent),
        canActivate: [roleGuard('ADMIN')]
      },
      { path: '403', title: 'Access denied · DevPulse', loadComponent: statusPage, data: { code: 403 } },
      { path: '404', title: 'Not found · DevPulse', loadComponent: statusPage, data: { code: 404 } },
      { path: '**', title: 'Not found · DevPulse', loadComponent: statusPage, data: { code: 404 } }
    ]
  }
];
