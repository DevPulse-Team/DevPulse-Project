import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { SettingsService } from '../../core/services/settings.service';
import { UserService } from '../../core/services/user.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ThemeService } from '../../core/services/theme.service';
import { toAppError } from '../../core/models/problem.model';
import { UsersAdminComponent } from './users-admin/users-admin.component';

type TabType = 'general' | 'monitoring' | 'recommendations' | 'notifications' | 'security' | 'users';

const CATEGORIES = [
  { value: 'SERVER_ERROR', label: 'Server errors', hint: '5xx responses from the endpoint' },
  { value: 'DEPENDENCY', label: 'Dependencies', hint: 'Upstream services, databases, third parties' },
  { value: 'PERFORMANCE', label: 'Performance', hint: 'Slow responses and timeouts' },
  { value: 'NETWORK', label: 'Network', hint: 'DNS, TLS and connection failures' }
];

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('newPassword')?.value === group.get('confirmPassword')?.value ? null : { mismatch: true };
}

@Component({
  selector: 'app-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, UsersAdminComponent],
  template: `
    <header class="mb-6">
      <h1 class="page-title">Settings</h1>
      <p class="page-lede">Your preferences and defaults. Changes apply to your account only, unless marked as system-wide.</p>
    </header>

    <div class="tabs mb-6 overflow-x-auto" role="tablist" aria-label="Settings sections">
      @for (t of tabs(); track t.key) {
        <button type="button" role="tab" class="tab whitespace-nowrap" [class.tab-active]="activeTab() === t.key" [attr.aria-selected]="activeTab() === t.key" (click)="activeTab.set(t.key)">{{ t.label }}</button>
      }
    </div>

    <div role="tabpanel" class="max-w-2xl space-y-6">
      @switch (activeTab()) {
        @case ('general') {
          <form class="panel p-6" [formGroup]="generalForm" (ngSubmit)="saveGeneral()" novalidate>
            <h2 class="panel-title">Profile and display</h2>
            <div class="mt-5 space-y-5">
              <div>
                <label for="displayName" class="field-label">Display name</label>
                <input id="displayName" class="input" formControlName="displayName" maxlength="100" />
                @if (generalForm.controls.displayName.invalid && generalForm.controls.displayName.touched) { <p class="field-error">Use 1 to 100 characters.</p> }
              </div>
              <fieldset>
                <legend class="field-label">Theme</legend>
                <div class="inline-flex rounded-lg bg-gray-200/70 p-0.5 dark:bg-gray-800">
                  @for (opt of themes; track opt.value) {
                    <label class="cursor-pointer">
                      <input type="radio" class="peer sr-only" formControlName="theme" [value]="opt.value" />
                      <span class="block rounded-md px-4 py-1.5 text-sm font-medium text-gray-600 peer-checked:bg-white peer-checked:text-gray-900 peer-checked:shadow-[0_1px_2px_rgb(16_19_23/0.12)] peer-focus-visible:outline-2 peer-focus-visible:outline-primary-500 dark:text-gray-400 dark:peer-checked:bg-gray-700 dark:peer-checked:text-white">{{ opt.label }}</span>
                    </label>
                  }
                </div>
              </fieldset>
              <div>
                <label for="timezone" class="field-label">Time zone</label>
                <select id="timezone" class="input" formControlName="timezone">
                  @for (zone of timeZones; track zone) { <option [value]="zone">{{ zone }}</option> }
                </select>
                <p class="field-hint">Used for dates in emails and reports.</p>
              </div>
            </div>
            <div class="mt-6 flex justify-end"><button type="submit" class="btn btn-primary" [disabled]="saving() === 'general'">{{ saving() === 'general' ? 'Saving…' : 'Save' }}</button></div>
          </form>

          @if (authService.isAdmin()) {
            <form class="panel p-6" [formGroup]="systemForm" (ngSubmit)="saveSystem()" novalidate>
              <h2 class="panel-title">System-wide limits</h2>
              <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Apply to every account. Only administrators see this.</p>
              <div class="mt-5 grid gap-5 sm:grid-cols-2">
                @for (f of systemFields; track f.key) {
                  <div>
                    <label class="field-label" [for]="'sys-' + f.key">{{ f.label }}</label>
                    <input class="input tabular" type="number" [id]="'sys-' + f.key" [formControlName]="f.key" [min]="f.min" [attr.max]="f.max" />
                    <p class="field-hint">{{ f.max ? f.min + ' to ' + f.max + ' ' + f.unit : 'At least ' + f.min + ' day' }}</p>
                  </div>
                }
              </div>
              @if (systemForm.invalid && systemForm.touched) { <p class="field-error">Each value must stay within the range shown under it.</p> }
              <div class="mt-6 flex justify-end"><button type="submit" class="btn btn-primary" [disabled]="saving() === 'system'">{{ saving() === 'system' ? 'Saving…' : 'Save system limits' }}</button></div>
            </form>
          }
        }

        @case ('monitoring') {
          <form class="panel p-6" [formGroup]="monitoringForm" (ngSubmit)="saveMonitoring()" novalidate>
            <h2 class="panel-title">Defaults for new monitors</h2>
            <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Pre-filled when you add a monitor. Existing monitors keep their own values.</p>
            <div class="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label for="defaultIntervalSeconds" class="field-label">Check every (seconds)</label>
                <input id="defaultIntervalSeconds" type="number" class="input tabular" formControlName="defaultIntervalSeconds" min="10" max="86400" />
              </div>
              <div>
                <label for="requestTimeoutMs" class="field-label">Timeout (ms)</label>
                <input id="requestTimeoutMs" type="number" class="input tabular" formControlName="requestTimeoutMs" min="1000" max="30000" />
              </div>
              <div>
                <label for="failureThreshold" class="field-label">Mark down after (failed checks)</label>
                <input id="failureThreshold" type="number" class="input tabular" formControlName="failureThreshold" min="1" max="10" />
              </div>
              <div>
                <label for="latencyThresholdMs" class="field-label">Degraded above (ms)</label>
                <input id="latencyThresholdMs" type="number" class="input tabular" formControlName="latencyThresholdMs" min="100" max="60000" />
              </div>
            </div>
            @if (monitoringForm.invalid && monitoringForm.touched) {
              <p class="field-error">Interval 10 to 86400 s, timeout 1000 to 30000 ms, threshold 1 to 10, latency 100 to 60000 ms.</p>
            }
            <label class="mt-5 flex items-start gap-3 text-sm">
              <input type="checkbox" class="mt-0.5 h-4 w-4 rounded accent-primary-600" formControlName="automaticMonitoringEnabled" />
              <span><span class="font-medium text-gray-800 dark:text-gray-200">Run checks automatically</span>
                <span class="block text-gray-500 dark:text-gray-400">Turn off to pause checking for all of your monitors at once.</span></span>
            </label>
            <div class="mt-6 flex justify-end"><button type="submit" class="btn btn-primary" [disabled]="saving() === 'monitoring'">{{ saving() === 'monitoring' ? 'Saving…' : 'Save' }}</button></div>
          </form>
        }

        @case ('recommendations') {
          <form class="panel p-6" (ngSubmit)="saveRecommendations()">
            <h2 class="panel-title">Suggested next steps</h2>
            <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Incidents can include checks to run, matched to their cause.</p>
            <label class="mt-5 flex items-start gap-3 text-sm">
              <input type="checkbox" class="mt-0.5 h-4 w-4 rounded accent-primary-600" [checked]="recsEnabled()" (change)="recsEnabled.set($any($event.target).checked)" />
              <span class="font-medium text-gray-800 dark:text-gray-200">Show recommendations on incidents</span>
            </label>
            <fieldset class="mt-5" [disabled]="!recsEnabled()" [class.opacity-50]="!recsEnabled()">
              <legend class="field-label">Categories</legend>
              <div class="space-y-3">
                @for (c of categories; track c.value) {
                  <label class="flex items-start gap-3 text-sm">
                    <input type="checkbox" class="mt-0.5 h-4 w-4 rounded accent-primary-600" [checked]="recsCategories().includes(c.value)" (change)="toggleCategory(c.value, $any($event.target).checked)" />
                    <span><span class="text-gray-800 dark:text-gray-200">{{ c.label }}</span><span class="block text-gray-500 dark:text-gray-400">{{ c.hint }}</span></span>
                  </label>
                }
              </div>
            </fieldset>
            @if (recsEnabled() && recsCategories().length === 0) { <p class="field-error">Choose at least one category, or turn recommendations off.</p> }
            <div class="mt-6 flex justify-end">
              <button type="submit" class="btn btn-primary" [disabled]="saving() === 'recommendations' || (recsEnabled() && recsCategories().length === 0)">{{ saving() === 'recommendations' ? 'Saving…' : 'Save' }}</button>
            </div>
          </form>
        }

        @case ('notifications') {
          <form class="panel p-6" [formGroup]="notificationsForm" (ngSubmit)="saveNotifications()">
            <h2 class="panel-title">How you're notified</h2>
            <div class="mt-5 space-y-4">
              <label class="flex items-start gap-3 text-sm">
                <input type="checkbox" class="mt-0.5 h-4 w-4 rounded accent-primary-600" formControlName="inApp" />
                <span><span class="font-medium text-gray-800 dark:text-gray-200">In the app</span><span class="block text-gray-500 dark:text-gray-400">The bell in the top bar and the Notifications page.</span></span>
              </label>
              <label class="flex items-start gap-3 text-sm">
                <input type="checkbox" class="mt-0.5 h-4 w-4 rounded accent-primary-600" formControlName="email" />
                <span><span class="font-medium text-gray-800 dark:text-gray-200">By email</span><span class="block text-gray-500 dark:text-gray-400">Sent to {{ authService.currentUser()?.email }}. Requires the server's email delivery to be configured.</span></span>
              </label>
            </div>
            <div class="mt-6 flex justify-end"><button type="submit" class="btn btn-primary" [disabled]="saving() === 'notifications'">{{ saving() === 'notifications' ? 'Saving…' : 'Save' }}</button></div>
          </form>
        }

        @case ('security') {
          <form class="panel p-6" [formGroup]="passwordForm" (ngSubmit)="savePassword()" novalidate>
            <h2 class="panel-title">Change password</h2>
            <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">You'll stay signed in here; other sessions are signed out.</p>
            <div class="mt-5 space-y-5">
              <div>
                <label for="currentPassword" class="field-label">Current password</label>
                <input id="currentPassword" type="password" class="input" formControlName="currentPassword" autocomplete="current-password" />
              </div>
              <div>
                <label for="newPassword" class="field-label">New password</label>
                <input id="newPassword" type="password" class="input" formControlName="newPassword" autocomplete="new-password" aria-describedby="pw-hint" />
                <p id="pw-hint" class="field-hint" [class.text-red-600!]="passwordForm.controls.newPassword.invalid && passwordForm.controls.newPassword.touched">At least 12 characters, with a letter and a digit.</p>
              </div>
              <div>
                <label for="confirmPassword" class="field-label">Confirm new password</label>
                <input id="confirmPassword" type="password" class="input" formControlName="confirmPassword" autocomplete="new-password" />
                @if (passwordForm.hasError('mismatch') && passwordForm.controls.confirmPassword.touched) { <p class="field-error">The two passwords don't match.</p> }
              </div>
              @if (passwordError()) { <p class="field-error" role="alert">{{ passwordError() }}</p> }
            </div>
            <div class="mt-6 flex justify-end"><button type="submit" class="btn btn-primary" [disabled]="saving() === 'security'">{{ saving() === 'security' ? 'Saving…' : 'Change password' }}</button></div>
          </form>
        }

        @case ('users') {
          @if (authService.isAdmin()) { <div class="max-w-none"><app-users-admin></app-users-admin></div> }
        }
      }
    </div>
  `
})
export class SettingsComponent implements OnInit {
  private readonly settingsService = inject(SettingsService);
  private readonly userService = inject(UserService);
  readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly themeService = inject(ThemeService);

  readonly activeTab = signal<TabType>('general');
  readonly saving = signal<TabType | 'system' | null>(null);
  readonly passwordError = signal<string | null>(null);
  readonly recsEnabled = signal(true);
  readonly recsCategories = signal<string[]>([]);

  readonly categories = CATEGORIES;
  readonly themes = [{ value: 'LIGHT', label: 'Light' }, { value: 'DARK', label: 'Dark' }];
  readonly timeZones: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['UTC'];
  readonly systemFields = [
    { key: 'minCheckIntervalSeconds', label: 'Shortest check interval', min: 10, max: 3600, unit: 'seconds' },
    { key: 'retentionCheckResultsDays', label: 'Keep raw checks', min: 1, max: null, unit: 'days' },
    { key: 'retentionAggregatesDays', label: 'Keep hourly aggregates', min: 1, max: null, unit: 'days' },
    { key: 'retentionClosedIncidentsDays', label: 'Keep resolved incidents', min: 1, max: null, unit: 'days' },
    { key: 'retentionNotificationsDays', label: 'Keep notifications', min: 1, max: null, unit: 'days' }
  ] as const;

  tabs() {
    const tabs: { key: TabType; label: string }[] = [
      { key: 'general', label: 'General' },
      { key: 'monitoring', label: 'Monitoring' },
      { key: 'recommendations', label: 'Recommendations' },
      { key: 'notifications', label: 'Notifications' },
      { key: 'security', label: 'Security' }
    ];
    if (this.authService.isAdmin()) tabs.push({ key: 'users', label: 'Users and roles' });
    return tabs;
  }

  readonly generalForm = new FormGroup({
    displayName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    theme: new FormControl<'LIGHT' | 'DARK'>('LIGHT', { nonNullable: true }),
    timezone: new FormControl('UTC', { nonNullable: true, validators: [Validators.required] })
  });

  readonly systemForm = new FormGroup({
    minCheckIntervalSeconds: new FormControl(30, { nonNullable: true, validators: [Validators.required, Validators.min(10), Validators.max(3600)] }),
    retentionCheckResultsDays: new FormControl(30, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    retentionAggregatesDays: new FormControl(365, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    retentionClosedIncidentsDays: new FormControl(365, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    retentionNotificationsDays: new FormControl(90, { nonNullable: true, validators: [Validators.required, Validators.min(1)] })
  });

  readonly monitoringForm = new FormGroup({
    defaultIntervalSeconds: new FormControl(60, { nonNullable: true, validators: [Validators.required, Validators.min(10), Validators.max(86400)] }),
    requestTimeoutMs: new FormControl(10000, { nonNullable: true, validators: [Validators.required, Validators.min(1000), Validators.max(30000)] }),
    failureThreshold: new FormControl(3, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(10)] }),
    latencyThresholdMs: new FormControl(1000, { nonNullable: true, validators: [Validators.required, Validators.min(100), Validators.max(60000)] }),
    automaticMonitoringEnabled: new FormControl(true, { nonNullable: true })
  });

  readonly notificationsForm = new FormGroup({
    inApp: new FormControl(true, { nonNullable: true }),
    email: new FormControl(false, { nonNullable: true })
  });

  readonly passwordForm = new FormGroup({
    currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    newPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(12), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)] }),
    confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] })
  }, { validators: [passwordsMatch] });

  ngOnInit(): void {
    const user = this.authService.currentUser();
    if (user) this.generalForm.patchValue({ displayName: user.displayName });

    this.settingsService.getUserSettings().subscribe({
      next: s => {
        this.generalForm.patchValue({ theme: s.general.theme, timezone: s.general.timezone });
        this.monitoringForm.patchValue(s.monitoring);
        this.recsEnabled.set(s.recommendations.enabled);
        this.recsCategories.set([...s.recommendations.categories]);
        this.notificationsForm.patchValue(s.notifications);
      },
      error: () => undefined
    });

    if (this.authService.isAdmin()) {
      this.settingsService.getSystemSettings().subscribe({ next: s => this.systemForm.patchValue(s), error: () => undefined });
    }
  }

  toggleCategory(value: string, checked: boolean): void {
    this.recsCategories.update(list => (checked ? [...new Set([...list, value])] : list.filter(c => c !== value)));
  }

  saveGeneral(): void {
    this.generalForm.markAllAsTouched();
    if (this.generalForm.invalid) return;
    this.saving.set('general');
    const { displayName, theme, timezone } = this.generalForm.getRawValue();
    this.userService.updateProfile(displayName.trim()).subscribe({
      next: updatedUser => {
        this.authService.currentUser.set(updatedUser);
        this.settingsService.updateGeneral({ theme, timezone }).subscribe({
          next: () => {
            this.themeService.applyServerTheme(theme);
            this.done('Preferences saved');
          },
          error: () => this.saving.set(null)
        });
      },
      error: () => this.saving.set(null)
    });
  }

  saveSystem(): void {
    this.systemForm.markAllAsTouched();
    if (this.systemForm.invalid) return;
    this.saving.set('system');
    this.settingsService.updateSystemSettings(this.systemForm.getRawValue()).subscribe({
      next: s => {
        this.systemForm.patchValue(s);
        this.done('System limits saved');
      },
      error: () => this.saving.set(null)
    });
  }

  saveMonitoring(): void {
    this.monitoringForm.markAllAsTouched();
    if (this.monitoringForm.invalid) return;
    this.saving.set('monitoring');
    this.settingsService.updateMonitoring(this.monitoringForm.getRawValue()).subscribe({
      next: () => this.done('Monitoring defaults saved'),
      error: () => this.saving.set(null)
    });
  }

  saveRecommendations(): void {
    this.saving.set('recommendations');
    this.settingsService.updateRecommendations({ enabled: this.recsEnabled(), categories: this.recsCategories() }).subscribe({
      next: () => this.done('Recommendation settings saved'),
      error: () => this.saving.set(null)
    });
  }

  saveNotifications(): void {
    this.saving.set('notifications');
    this.settingsService.updateNotifications(this.notificationsForm.getRawValue()).subscribe({
      next: () => this.done('Notification settings saved'),
      error: () => this.saving.set(null)
    });
  }

  savePassword(): void {
    this.passwordForm.markAllAsTouched();
    this.passwordError.set(null);
    if (this.passwordForm.invalid) return;
    this.saving.set('security');
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.userService.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.passwordForm.reset();
        this.done('Password changed');
      },
      error: err => {
        this.saving.set(null);
        const e = toAppError(err);
        this.passwordError.set(e.fieldErrors[0]?.message ?? e.message);
      }
    });
  }

  private done(message: string): void {
    this.saving.set(null);
    this.toastService.success(message);
  }
}
