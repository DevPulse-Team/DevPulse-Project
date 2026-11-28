import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MonitorService } from '../../../core/services/monitor.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { HttpMethod } from '../../../core/models/monitor.model';
import { AppError, toAppError } from '../../../core/models/problem.model';

/** Client checks mirror the server (which stays authoritative): http(s) only, no credentials, no whitespace. */
function safeUrl(control: AbstractControl<string>): ValidationErrors | null {
  const value = (control.value ?? '').trim();
  if (!value) return null;
  if (/\s/.test(value)) return { url: 'URLs cannot contain spaces.' };
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { url: 'Enter a full URL, including https://.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { url: 'Only http:// and https:// URLs can be monitored.' };
  if (parsed.username || parsed.password) return { url: 'Remove the user name and password from the URL.' };
  return null;
}

function timeoutBelowInterval(group: AbstractControl): ValidationErrors | null {
  const interval = group.get('intervalSeconds')?.value;
  const timeout = group.get('timeoutMs')?.value;
  return interval != null && timeout != null && timeout >= interval * 1000 ? { timeoutGeInterval: true } : null;
}

@Component({
  selector: 'app-monitor-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="mx-auto max-w-3xl">
      <nav aria-label="Breadcrumb" class="mb-3 text-sm">
        <a [routerLink]="id() ? ['/monitors', id()] : ['/monitors']" class="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">
          {{ id() ? 'Back to monitor' : 'Monitors' }}
        </a>
      </nav>
      <header class="mb-6">
        <h1 class="page-title">{{ id() ? 'Edit monitor' : 'Add a monitor' }}</h1>
        <p class="page-lede">DevPulse requests this URL from outside your network on the schedule you set, and opens an incident when it fails.</p>
      </header>

      @if (formError(); as err) {
        <div class="mb-6 flex gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200" role="alert">
          <span class="signal-dot mt-1.5 bg-red-500" aria-hidden="true"></span>
          <span>{{ err.message }}@if (err.code === 'OPTIMISTIC_LOCK_CONFLICT') { <button type="button" class="ml-1 font-medium underline" (click)="reload()">Reload the latest version</button> }</span>
        </div>
      }

      <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate class="space-y-6">
        <section class="panel p-6" aria-labelledby="endpoint-title">
          <h2 id="endpoint-title" class="panel-title">Endpoint</h2>
          <div class="mt-5 space-y-5">
            <div>
              <label for="name" class="field-label">Name</label>
              <input id="name" class="input" formControlName="name" maxlength="120" placeholder="Payments API" [attr.aria-invalid]="showError('name')" aria-describedby="name-msg" />
              @if (showError('name')) { <p id="name-msg" class="field-error">{{ errorText('name', 'Give the monitor a name of up to 120 characters.') }}</p> }
            </div>
            <div class="grid gap-3 sm:grid-cols-[8rem_1fr]">
              <div>
                <label for="httpMethod" class="field-label">Method</label>
                <select id="httpMethod" class="input" formControlName="httpMethod">
                  <option value="GET">GET</option>
                  <option value="HEAD">HEAD</option>
                </select>
              </div>
              <div>
                <label for="url" class="field-label">URL</label>
                <input id="url" type="url" class="input" formControlName="url" maxlength="2048" placeholder="https://api.example.com/health" autocomplete="off" spellcheck="false"
                       [attr.aria-invalid]="showError('url')" aria-describedby="url-msg" />
                @if (showError('url')) {
                  <p id="url-msg" class="field-error">{{ errorText('url', 'Enter the URL to check.') }}</p>
                } @else {
                  <p id="url-msg" class="field-hint">Private and internal addresses are refused for security.</p>
                }
              </div>
            </div>
          </div>
        </section>

        <section class="panel p-6" aria-labelledby="healthy-title">
          <h2 id="healthy-title" class="panel-title">What counts as healthy</h2>
          <div class="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label for="expectedStatusCodes" class="field-label">Expected status codes</label>
              <input id="expectedStatusCodes" class="input" formControlName="expectedStatusCodes" placeholder="200-299" [attr.aria-invalid]="showError('expectedStatusCodes')" aria-describedby="codes-msg" />
              @if (showError('expectedStatusCodes')) {
                <p id="codes-msg" class="field-error">{{ errorText('expectedStatusCodes', 'Use codes and ranges separated by commas, like 200-299,304.') }}</p>
              } @else {
                <p id="codes-msg" class="field-hint">Codes and ranges, like 200-299,304.</p>
              }
            </div>
            <div>
              <label for="expectedKeyword" class="field-label">Required text in response <span class="font-normal text-gray-500 dark:text-gray-400">(optional)</span></label>
              <input id="expectedKeyword" class="input" formControlName="expectedKeyword" maxlength="255" placeholder="ok" aria-describedby="keyword-msg" />
              <p id="keyword-msg" class="field-hint">The check fails if the body doesn't contain it. Ignored for HEAD.</p>
            </div>
          </div>
          <label class="mt-5 flex items-start gap-3 text-sm">
            <input type="checkbox" formControlName="followRedirects" class="mt-0.5 h-4 w-4 rounded border-gray-300 accent-primary-600" />
            <span><span class="font-medium text-gray-800 dark:text-gray-200">Follow redirects</span>
              <span class="block text-gray-500 dark:text-gray-400">Each hop is validated against the same address rules.</span></span>
          </label>
        </section>

        <section class="panel p-6" aria-labelledby="schedule-title">
          <h2 id="schedule-title" class="panel-title">Schedule and thresholds</h2>
          @if (!id()) { <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Pre-filled from your monitoring settings.</p> }
          <div class="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label for="intervalSeconds" class="field-label">Check every (seconds)</label>
              <input id="intervalSeconds" type="number" class="input tabular" formControlName="intervalSeconds" min="10" max="86400" [attr.aria-invalid]="showError('intervalSeconds')" />
              @if (showError('intervalSeconds')) { <p class="field-error">{{ errorText('intervalSeconds', 'Between 10 and 86400 seconds.') }}</p> }
            </div>
            <div>
              <label for="timeoutMs" class="field-label">Timeout (ms)</label>
              <input id="timeoutMs" type="number" class="input tabular" formControlName="timeoutMs" min="1000" max="30000" [attr.aria-invalid]="showError('timeoutMs') || form.hasError('timeoutGeInterval')" />
              @if (showError('timeoutMs')) {
                <p class="field-error">{{ errorText('timeoutMs', 'Between 1000 and 30000 ms.') }}</p>
              } @else if (form.hasError('timeoutGeInterval')) {
                <p class="field-error">The timeout must be shorter than the check interval.</p>
              }
            </div>
            <div>
              <label for="failureThreshold" class="field-label">Mark down after (failed checks)</label>
              <input id="failureThreshold" type="number" class="input tabular" formControlName="failureThreshold" min="1" max="10" [attr.aria-invalid]="showError('failureThreshold')" />
              @if (showError('failureThreshold')) { <p class="field-error">{{ errorText('failureThreshold', 'Between 1 and 10.') }}</p> }
            </div>
            <div>
              <label for="latencyThresholdMs" class="field-label">Degraded above (ms)</label>
              <input id="latencyThresholdMs" type="number" class="input tabular" formControlName="latencyThresholdMs" min="100" max="60000" [attr.aria-invalid]="showError('latencyThresholdMs')" />
              @if (showError('latencyThresholdMs')) { <p class="field-error">{{ errorText('latencyThresholdMs', 'Between 100 and 60000 ms.') }}</p> }
            </div>
          </div>
        </section>

        <div class="flex items-center justify-end gap-2">
          <a [routerLink]="id() ? ['/monitors', id()] : ['/monitors']" class="btn btn-ghost">Cancel</a>
          <button type="submit" class="btn btn-primary" [disabled]="submitting()">
            {{ submitting() ? 'Saving…' : (id() ? 'Save changes' : 'Add monitor') }}
          </button>
        </div>
      </form>
    </div>
  `
})
export class MonitorFormComponent implements OnInit {
  /** Present on /monitors/:id/edit (router input binding). */
  readonly id = input<string | undefined>();

  private readonly monitorService = inject(MonitorService);
  private readonly settingsService = inject(SettingsService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly formError = signal<AppError | null>(null);
  /** Server-side messages keyed by field, shown under the matching control. */
  private readonly serverErrors = signal<Record<string, string>>({});
  private version = 0;

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    url: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(2048), safeUrl] }),
    httpMethod: new FormControl<HttpMethod>('GET', { nonNullable: true }),
    expectedStatusCodes: new FormControl('200-299', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d{3}(-\d{3})?(,\d{3}(-\d{3})?)*$/)] }),
    expectedKeyword: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    followRedirects: new FormControl(true, { nonNullable: true }),
    intervalSeconds: new FormControl(60, { nonNullable: true, validators: [Validators.required, Validators.min(10), Validators.max(86400)] }),
    timeoutMs: new FormControl(10000, { nonNullable: true, validators: [Validators.required, Validators.min(1000), Validators.max(30000)] }),
    failureThreshold: new FormControl(3, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(10)] }),
    latencyThresholdMs: new FormControl(1000, { nonNullable: true, validators: [Validators.required, Validators.min(100), Validators.max(60000)] })
  }, { validators: [timeoutBelowInterval] });

  ngOnInit(): void {
    // A server message disappears as soon as the user edits that field.
    for (const [name, control] of Object.entries(this.form.controls) as [string, AbstractControl][]) {
      control.valueChanges.subscribe(() => {
        if (this.serverErrors()[name]) {
          const { [name]: _removed, ...rest } = this.serverErrors();
          this.serverErrors.set(rest);
          control.updateValueAndValidity({ emitEvent: false });
        }
      });
    }

    if (this.id()) {
      this.reload();
    } else {
      this.settingsService.getUserSettings().subscribe({
        next: s => this.form.patchValue({
          intervalSeconds: s.monitoring.defaultIntervalSeconds,
          timeoutMs: s.monitoring.requestTimeoutMs,
          failureThreshold: s.monitoring.failureThreshold,
          latencyThresholdMs: s.monitoring.latencyThresholdMs
        }),
        error: () => undefined
      });
    }
  }

  reload(): void {
    const id = this.id();
    if (!id) return;
    this.formError.set(null);
    this.monitorService.getMonitor(id).subscribe({
      next: m => {
        this.version = m.version;
        this.form.reset({
          name: m.name,
          url: m.url,
          httpMethod: m.httpMethod,
          expectedStatusCodes: m.expectedStatusCodes,
          expectedKeyword: m.expectedKeyword ?? '',
          followRedirects: m.followRedirects,
          intervalSeconds: m.intervalSeconds,
          timeoutMs: m.timeoutMs,
          failureThreshold: m.failureThreshold,
          latencyThresholdMs: m.latencyThresholdMs
        });
      },
      error: err => this.formError.set(toAppError(err))
    });
  }

  showError(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return !!this.serverErrors()[name] || (control.invalid && (control.touched || control.dirty));
  }

  errorText(name: keyof typeof this.form.controls, fallback: string): string {
    const server = this.serverErrors()[name];
    if (server) return server;
    const urlError = this.form.controls[name].errors?.['url'];
    return typeof urlError === 'string' ? urlError : fallback;
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.submitting.set(true);
    this.formError.set(null);
    this.serverErrors.set({});

    const v = this.form.getRawValue();
    const payload = { ...v, name: v.name.trim(), url: v.url.trim(), expectedKeyword: v.expectedKeyword.trim() || undefined };
    const id = this.id();
    const request$ = id
      ? this.monitorService.updateMonitor(id, { ...payload, version: this.version })
      : this.monitorService.createMonitor(payload);

    request$.subscribe({
      next: saved => {
        this.toastService.success(id ? 'Changes saved' : `${saved.name} added. The first check runs now.`);
        this.router.navigate(['/monitors', saved.id]);
      },
      error: err => {
        this.submitting.set(false);
        const appError = toAppError(err);
        const fieldMessages: Record<string, string> = {};
        for (const fe of appError.fieldErrors) fieldMessages[fe.field] = fe.message;
        if (appError.code === 'URL_NOT_ALLOWED') fieldMessages['url'] = 'This address is not allowed. Use a public http(s) endpoint.';
        if (appError.code === 'MONITOR_NAME_EXISTS') fieldMessages['name'] = 'You already have a monitor with this name.';
        this.serverErrors.set(fieldMessages);
        if (Object.keys(fieldMessages).length === 0) this.formError.set(appError);
      }
    });
  }
}
