import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { SettingsService } from '../../core/services/settings.service';
import { UserService } from '../../core/services/user.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ThemeService } from '../../core/services/theme.service';
import { UsersAdminComponent } from './users-admin/users-admin.component';
import { UserSettings } from '../../core/models/settings.model';

type TabType = 'general' | 'security' | 'monitoring' | 'recommendations' | 'notifications' | 'users';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, UsersAdminComponent],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Workspace Settings</h1>
        <p class="text-sm text-gray-500 dark:text-gray-400">Configure monitoring parameters, preferences, and security</p>
      </div>

      <!-- Navigation Tabs -->
      <div class="border-b border-gray-200 dark:border-gray-700">
        <ul class="flex flex-wrap -mb-px text-sm font-medium text-center text-gray-500 dark:text-gray-400">
          <li class="me-2">
            <button
              (click)="activeTab.set('general')"
              [class]="activeTab() === 'general' ? 'text-primary-600 border-primary-600 dark:text-primary-500 dark:border-primary-500' : 'border-transparent hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300'"
              class="inline-block p-4 border-b-2 rounded-t-lg font-semibold"
            >
              General
            </button>
          </li>
          <li class="me-2">
            <button
              (click)="activeTab.set('security')"
              [class]="activeTab() === 'security' ? 'text-primary-600 border-primary-600 dark:text-primary-500 dark:border-primary-500' : 'border-transparent hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300'"
              class="inline-block p-4 border-b-2 rounded-t-lg font-semibold"
            >
              Security
            </button>
          </li>
          <li class="me-2">
            <button
              (click)="activeTab.set('monitoring')"
              [class]="activeTab() === 'monitoring' ? 'text-primary-600 border-primary-600 dark:text-primary-500 dark:border-primary-500' : 'border-transparent hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300'"
              class="inline-block p-4 border-b-2 rounded-t-lg font-semibold"
            >
              Monitoring
            </button>
          </li>
          <li class="me-2">
            <button
              (click)="activeTab.set('recommendations')"
              [class]="activeTab() === 'recommendations' ? 'text-primary-600 border-primary-600 dark:text-primary-500 dark:border-primary-500' : 'border-transparent hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300'"
              class="inline-block p-4 border-b-2 rounded-t-lg font-semibold"
            >
              Recommendations
            </button>
          </li>
          <li class="me-2">
            <button
              (click)="activeTab.set('notifications')"
              [class]="activeTab() === 'notifications' ? 'text-primary-600 border-primary-600 dark:text-primary-500 dark:border-primary-500' : 'border-transparent hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300'"
              class="inline-block p-4 border-b-2 rounded-t-lg font-semibold"
            >
              Notifications
            </button>
          </li>
          @if (authService.isAdmin()) {
            <li class="me-2">
              <button
                (click)="activeTab.set('users')"
                [class]="activeTab() === 'users' ? 'text-primary-600 border-primary-600 dark:text-primary-500 dark:border-primary-500' : 'border-transparent hover:text-gray-600 hover:border-gray-300 dark:hover:text-gray-300'"
                class="inline-block p-4 border-b-2 rounded-t-lg font-semibold"
              >
                Users &amp; Roles
              </button>
            </li>
          }
        </ul>
      </div>

      <!-- Tab Contents -->
      <div class="mt-4">
        <!-- GENERAL TAB -->
        @if (activeTab() === 'general') {
          <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 max-w-xl space-y-6">
            <h3 class="text-lg font-semibold text-gray-900 dark:text-white">Profile &amp; Display Preferences</h3>

            <form [formGroup]="generalForm" (ngSubmit)="saveGeneral()" class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">Display Name</label>
                <input
                  type="text"
                  formControlName="displayName"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">Interface Theme</label>
                <select
                  formControlName="theme"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                >
                  <option value="LIGHT">Light Theme</option>
                  <option value="DARK">Dark Theme</option>
                </select>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">Timezone</label>
                <input
                  type="text"
                  formControlName="timezone"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
                <p class="mt-1 text-xs text-gray-400">IANA timezone string, e.g. UTC, Europe/Paris, America/New_York</p>
              </div>

              <button
                type="submit"
                [disabled]="generalForm.invalid || isSaving()"
                class="px-5 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 disabled:opacity-50"
              >
                Save General Preferences
              </button>
            </form>
          </div>
        }

        <!-- SECURITY TAB -->
        @if (activeTab() === 'security') {
          <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 max-w-xl space-y-6">
            <h3 class="text-lg font-semibold text-gray-900 dark:text-white">Change Account Password</h3>

            <form [formGroup]="passwordForm" (ngSubmit)="savePassword()" class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">Current Password</label>
                <input
                  type="password"
                  formControlName="currentPassword"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">New Password</label>
                <input
                  type="password"
                  formControlName="newPassword"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
                <p class="mt-1 text-xs text-gray-400">Min 12 chars, letters + digits. Changing password revokes active sessions.</p>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">Confirm New Password</label>
                <input
                  type="password"
                  formControlName="confirmPassword"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
              </div>

              <button
                type="submit"
                [disabled]="passwordForm.invalid || isSaving()"
                class="px-5 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 disabled:opacity-50"
              >
                Update Password
              </button>
            </form>
          </div>
        }

        <!-- MONITORING TAB -->
        @if (activeTab() === 'monitoring') {
          <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 max-w-xl space-y-6">
            <h3 class="text-lg font-semibold text-gray-900 dark:text-white">Default Monitoring Parameters</h3>
            <p class="text-sm text-gray-500 dark:text-gray-400">These values populate new monitors by default</p>

            <form [formGroup]="monitoringForm" (ngSubmit)="saveMonitoring()" class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">Default Interval (seconds)</label>
                <input
                  type="number"
                  formControlName="defaultIntervalSeconds"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">HTTP Timeout (ms)</label>
                <input
                  type="number"
                  formControlName="requestTimeoutMs"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">Failure Threshold (consecutive checks)</label>
                <input
                  type="number"
                  formControlName="failureThreshold"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">Latency Degradation Threshold (ms)</label>
                <input
                  type="number"
                  formControlName="latencyThresholdMs"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
              </div>

              <div class="flex items-center gap-3 pt-2">
                <input
                  id="autoMonitoring"
                  type="checkbox"
                  formControlName="automaticMonitoringEnabled"
                  class="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500 dark:focus:ring-primary-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                />
                <label for="autoMonitoring" class="text-sm font-medium text-gray-900 dark:text-gray-300">
                  Global Automatic Monitoring Enabled (pausing halts all checks for your account)
                </label>
              </div>

              <button
                type="submit"
                [disabled]="monitoringForm.invalid || isSaving()"
                class="px-5 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 disabled:opacity-50"
              >
                Save Monitoring Settings
              </button>
            </form>
          </div>
        }

        <!-- RECOMMENDATIONS TAB -->
        @if (activeTab() === 'recommendations') {
          <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 max-w-xl space-y-6">
            <h3 class="text-lg font-semibold text-gray-900 dark:text-white">Remediation Recommendations</h3>
            <p class="text-sm text-gray-500 dark:text-gray-400">Control suggestion engine behavior for active incidents</p>

            <form [formGroup]="recommendationsForm" (ngSubmit)="saveRecommendations()" class="space-y-4">
              <div class="flex items-center gap-3">
                <input
                  id="recsEnabled"
                  type="checkbox"
                  formControlName="enabled"
                  class="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500"
                />
                <label for="recsEnabled" class="text-sm font-medium text-gray-900 dark:text-gray-300">
                  Enable Actionable Incident Recommendations
                </label>
              </div>

              <button
                type="submit"
                [disabled]="isSaving()"
                class="px-5 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 disabled:opacity-50"
              >
                Save Recommendation Settings
              </button>
            </form>
          </div>
        }

        <!-- NOTIFICATIONS TAB -->
        @if (activeTab() === 'notifications') {
          <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 max-w-xl space-y-6">
            <h3 class="text-lg font-semibold text-gray-900 dark:text-white">Notification Channels</h3>
            <p class="text-sm text-gray-500 dark:text-gray-400">Select how alerts and incident updates reach you</p>

            <form [formGroup]="notificationsForm" (ngSubmit)="saveNotifications()" class="space-y-4">
              <div class="flex items-center gap-3">
                <input
                  id="inAppNotifs"
                  type="checkbox"
                  formControlName="inApp"
                  class="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500"
                />
                <label for="inAppNotifs" class="text-sm font-medium text-gray-900 dark:text-gray-300">
                  In-App Notification Feed &amp; Header Bell
                </label>
              </div>

              <div class="flex items-center gap-3">
                <input
                  id="emailNotifs"
                  type="checkbox"
                  formControlName="email"
                  class="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500"
                />
                <label for="emailNotifs" class="text-sm font-medium text-gray-900 dark:text-gray-300">
                  Email Alerts (sent to registered account email)
                </label>
              </div>

              <button
                type="submit"
                [disabled]="isSaving()"
                class="px-5 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 disabled:opacity-50"
              >
                Save Notification Preferences
              </button>
            </form>
          </div>
        }

        <!-- USERS & ROLES TAB (ADMIN) -->
        @if (activeTab() === 'users' && authService.isAdmin()) {
          <app-users-admin></app-users-admin>
        }
      </div>
    </div>
  `
})
export class SettingsComponent implements OnInit {
  private fb = inject(FormBuilder);
  private settingsService = inject(SettingsService);
  private userService = inject(UserService);
  readonly authService = inject(AuthService);
  private toastService = inject(ToastService);
  private themeService = inject(ThemeService);

  readonly activeTab = signal<TabType>('general');
  readonly isSaving = signal(false);

  readonly generalForm = this.fb.group({
    displayName: ['', [Validators.required, Validators.minLength(2)]],
    theme: ['LIGHT', [Validators.required]],
    timezone: ['UTC', [Validators.required]]
  });

  readonly passwordForm = this.fb.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(12), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)]],
    confirmPassword: ['', [Validators.required]]
  });

  readonly monitoringForm = this.fb.group({
    defaultIntervalSeconds: [60, [Validators.required, Validators.min(10), Validators.max(86400)]],
    requestTimeoutMs: [10000, [Validators.required, Validators.min(1000), Validators.max(30000)]],
    failureThreshold: [3, [Validators.required, Validators.min(1), Validators.max(10)]],
    latencyThresholdMs: [1000, [Validators.required, Validators.min(100), Validators.max(60000)]],
    automaticMonitoringEnabled: [true]
  });

  readonly recommendationsForm = this.fb.group({
    enabled: [true]
  });

  readonly notificationsForm = this.fb.group({
    inApp: [true],
    email: [false]
  });

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(): void {
    const user = this.authService.currentUser();
    if (user) {
      this.generalForm.patchValue({ displayName: user.displayName });
    }

    this.settingsService.getUserSettings().subscribe({
      next: (s) => {
        this.generalForm.patchValue({
          theme: s.general.theme,
          timezone: s.general.timezone
        });
        this.monitoringForm.patchValue({
          defaultIntervalSeconds: s.monitoring.defaultIntervalSeconds,
          requestTimeoutMs: s.monitoring.requestTimeoutMs,
          failureThreshold: s.monitoring.failureThreshold,
          latencyThresholdMs: s.monitoring.latencyThresholdMs,
          automaticMonitoringEnabled: s.monitoring.automaticMonitoringEnabled
        });
        this.recommendationsForm.patchValue({
          enabled: s.recommendations.enabled
        });
        this.notificationsForm.patchValue({
          inApp: s.notifications.inApp,
          email: s.notifications.email
        });
      },
      error: () => {}
    });
  }

  saveGeneral(): void {
    if (this.generalForm.invalid) return;
    this.isSaving.set(true);
    const { displayName, theme, timezone } = this.generalForm.getRawValue();

    this.userService.updateProfile(displayName!).subscribe({
      next: (updatedUser) => {
        this.authService.currentUser.set(updatedUser);
        this.settingsService.updateGeneral({ theme: theme as 'LIGHT' | 'DARK', timezone: timezone! }).subscribe({
          next: () => {
            this.themeService.setTheme(theme === 'DARK' ? 'dark' : 'light');
            this.isSaving.set(false);
            this.toastService.success('General preferences updated');
          },
          error: (err) => {
            this.isSaving.set(false);
            this.toastService.error(err?.error?.detail || 'Failed to update preferences');
          }
        });
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toastService.error(err?.error?.detail || 'Failed to update profile');
      }
    });
  }

  savePassword(): void {
    if (this.passwordForm.invalid) return;
    const { currentPassword, newPassword, confirmPassword } = this.passwordForm.getRawValue();
    if (newPassword !== confirmPassword) {
      this.toastService.error('New passwords do not match');
      return;
    }

    this.isSaving.set(true);
    this.userService.changePassword(currentPassword!, newPassword!).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.passwordForm.reset();
        this.toastService.success('Password changed successfully');
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toastService.error(err?.error?.detail || 'Failed to change password');
      }
    });
  }

  saveMonitoring(): void {
    if (this.monitoringForm.invalid) return;
    this.isSaving.set(true);
    const val = this.monitoringForm.getRawValue();

    this.settingsService.updateMonitoring({
      defaultIntervalSeconds: Number(val.defaultIntervalSeconds),
      requestTimeoutMs: Number(val.requestTimeoutMs),
      failureThreshold: Number(val.failureThreshold),
      latencyThresholdMs: Number(val.latencyThresholdMs),
      automaticMonitoringEnabled: !!val.automaticMonitoringEnabled
    }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.toastService.success('Monitoring settings saved');
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toastService.error(err?.error?.detail || 'Failed to update monitoring settings');
      }
    });
  }

  saveRecommendations(): void {
    this.isSaving.set(true);
    const val = this.recommendationsForm.getRawValue();

    this.settingsService.updateRecommendations({
      enabled: !!val.enabled,
      categories: ['SERVER_ERROR', 'DEPENDENCY', 'PERFORMANCE', 'NETWORK']
    }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.toastService.success('Recommendation settings saved');
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toastService.error(err?.error?.detail || 'Failed to update recommendations');
      }
    });
  }

  saveNotifications(): void {
    this.isSaving.set(true);
    const val = this.notificationsForm.getRawValue();

    this.settingsService.updateNotifications({
      inApp: !!val.inApp,
      email: !!val.email
    }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.toastService.success('Notification settings saved');
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toastService.error(err?.error?.detail || 'Failed to update notifications');
      }
    });
  }
}
