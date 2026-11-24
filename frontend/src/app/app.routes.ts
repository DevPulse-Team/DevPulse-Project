import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { MonitorListComponent } from './features/monitors/monitor-list/monitor-list.component';
import { MonitorFormComponent } from './features/monitors/monitor-form/monitor-form.component';
import { MonitorDetailsComponent } from './features/monitors/monitor-details/monitor-details.component';
import { AlertsComponent } from './features/alerts/alerts.component';
import { IncidentsComponent } from './features/incidents/incidents.component';
import { AnalyticsComponent } from './features/analytics/analytics.component';
import { SettingsComponent } from './features/settings/settings.component';
import { LoginComponent } from './features/auth/login/login.component';
import { AcceptInvitationComponent } from './features/auth/accept-invitation/accept-invitation.component';
import { UsersAdminComponent } from './features/settings/users-admin/users-admin.component';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard]
  },
  {
    path: 'accept-invitation',
    component: AcceptInvitationComponent,
    canActivate: [guestGuard]
  },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'monitors', component: MonitorListComponent },
      { path: 'monitors/new', component: MonitorFormComponent },
      { path: 'monitors/:id', component: MonitorDetailsComponent },
      { path: 'monitors/:id/edit', component: MonitorFormComponent },
      { path: 'alerts', component: AlertsComponent },
      { path: 'incidents', component: IncidentsComponent },
      { path: 'analytics', component: AnalyticsComponent },
      { path: 'settings', component: SettingsComponent },
      {
        path: 'settings/users',
        component: UsersAdminComponent,
        canActivate: [roleGuard('ADMIN')]
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
