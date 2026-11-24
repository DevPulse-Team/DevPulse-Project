import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MonitorService } from '../../../core/services/monitor.service';
import { ToastService } from '../../../core/services/toast.service';
import { HttpMethod } from '../../../core/models/monitor.model';

@Component({
  selector: 'app-monitor-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="max-w-4xl mx-auto space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
            {{ isEditMode() ? 'Edit Monitor' : 'Create New Monitor' }}
          </h1>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            Configure URL, verification frequency, and validation thresholds
          </p>
        </div>
        <a
          routerLink="/monitors"
          class="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
        >
          Cancel
        </a>
      </div>

      @if (errorMessage()) {
        <div class="p-4 text-sm text-red-800 rounded-lg bg-red-50 dark:bg-gray-700 dark:text-red-400 border border-red-200 dark:border-red-800">
          {{ errorMessage() }}
        </div>
      }

      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-6 shadow-sm">
        <!-- Name -->
        <div>
          <label class="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
            Monitor Name <span class="text-red-500">*</span>
          </label>
          <input
            type="text"
            formControlName="name"
            placeholder="e.g. Production Authentication API"
            class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
          />
          @if (form.get('name')?.touched && form.get('name')?.invalid) {
            <p class="mt-1 text-xs text-red-600 dark:text-red-400">Name is required (1 to 120 characters)</p>
          }
        </div>

        <!-- Target URL & Method -->
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div class="md:col-span-1">
            <label class="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
              HTTP Method <span class="text-red-500">*</span>
            </label>
            <select
              formControlName="httpMethod"
              class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            >
              <option value="GET">GET</option>
              <option value="HEAD">HEAD</option>
            </select>
          </div>
          <div class="md:col-span-3">
            <label class="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
              Target URL <span class="text-red-500">*</span>
            </label>
            <input
              type="url"
              formControlName="url"
              placeholder="https://api.example.com/health"
              class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
            />
            @if (form.get('url')?.touched && form.get('url')?.invalid) {
              <p class="mt-1 text-xs text-red-600 dark:text-red-400">Enter a valid public HTTP or HTTPS URL (ports 80, 443, 8080, 8443)</p>
            }
          </div>
        </div>

        <!-- Expected Status & Keyword -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
              Expected Status Codes
            </label>
            <input
              type="text"
              formControlName="expectedStatusCodes"
              placeholder="200-299,301"
              class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
            />
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">Comma-separated codes or ranges (e.g. 200-299,301)</p>
          </div>
          <div>
            <label class="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
              Expected Keyword (optional)
            </label>
            <input
              type="text"
              formControlName="expectedKeyword"
              placeholder="e.g. status:ok"
              class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
            />
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">Case-sensitive keyword expected in response body</p>
          </div>
        </div>

        <!-- Follow redirects -->
        <div class="flex items-center">
          <input
            id="followRedirects"
            type="checkbox"
            formControlName="followRedirects"
            class="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500 dark:focus:ring-primary-600 dark:ring-offset-gray-800 dark:bg-gray-700 dark:border-gray-600"
          />
          <label for="followRedirects" class="ms-2 text-sm font-medium text-gray-900 dark:text-gray-300">
            Follow HTTP Redirects (up to 5 hops with SSRF validation on each hop)
          </label>
        </div>

        <hr class="border-gray-200 dark:border-gray-700" />

        <!-- Check Frequency and Timeout -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
              Check Interval (seconds) <span class="text-red-500">*</span>
            </label>
            <input
              type="number"
              formControlName="intervalSeconds"
              min="30"
              max="86400"
              class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">Minimum 30s, maximum 86400s (24h)</p>
          </div>
          <div>
            <label class="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
              Request Timeout (ms) <span class="text-red-500">*</span>
            </label>
            <input
              type="number"
              formControlName="timeoutMs"
              min="1000"
              max="30000"
              class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            @if (form.errors?.['timeoutGeInterval']) {
              <p class="mt-1 text-xs text-red-600 dark:text-red-400">Timeout must be strictly less than Interval (in milliseconds)</p>
            } @else {
              <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">1000 to 30000 ms (must be &lt; interval)</p>
            }
          </div>
        </div>

        <!-- Failure and Latency Thresholds -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
              Consecutive Failures Threshold <span class="text-red-500">*</span>
            </label>
            <input
              type="number"
              formControlName="failureThreshold"
              min="1"
              max="10"
              class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">Consecutive failures required to mark DOWN (1 to 10)</p>
          </div>
          <div>
            <label class="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
              Latency Threshold (ms) <span class="text-red-500">*</span>
            </label>
            <input
              type="number"
              formControlName="latencyThresholdMs"
              min="100"
              max="60000"
              class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">Exceeding this marks monitor DEGRADED (100 to 60000 ms)</p>
          </div>
        </div>

        <div class="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
          <a
            routerLink="/monitors"
            class="px-4 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600"
          >
            Cancel
          </a>
          <button
            type="submit"
            [disabled]="form.invalid || submitting()"
            class="px-5 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {{ submitting() ? 'Saving...' : (isEditMode() ? 'Save Changes' : 'Create Monitor') }}
          </button>
        </div>
      </form>
    </div>
  `
})
export class MonitorFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private monitorService = inject(MonitorService);
  private toastService = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly isEditMode = signal<boolean>(false);
  readonly submitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  monitorId: string | null = null;

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    url: ['', [Validators.required, Validators.maxLength(2048)]],
    httpMethod: ['GET' as HttpMethod, [Validators.required]],
    expectedStatusCodes: ['200-299', [Validators.required, Validators.pattern(/^(\d{3}(-\d{3})?)(,\d{3}(-\d{3})?)*$/)]],
    expectedKeyword: [''],
    followRedirects: [true],
    intervalSeconds: [60, [Validators.required, Validators.min(10), Validators.max(86400)]],
    timeoutMs: [10000, [Validators.required, Validators.min(1000), Validators.max(30000)]],
    failureThreshold: [3, [Validators.required, Validators.min(1), Validators.max(10)]],
    latencyThresholdMs: [1000, [Validators.required, Validators.min(100), Validators.max(60000)]]
  }, {
    validators: [
      group => {
        const interval = group.get('intervalSeconds')?.value;
        const timeout = group.get('timeoutMs')?.value;
        if (interval != null && timeout != null && timeout >= interval * 1000) {
          return { timeoutGeInterval: true };
        }
        return null;
      }
    ]
  });

  ngOnInit(): void {
    this.monitorId = this.route.snapshot.paramMap.get('id');
    if (this.monitorId) {
      this.isEditMode.set(true);
      this.monitorService.getMonitor(this.monitorId).subscribe({
        next: m => {
          this.form.patchValue({
            name: m.name,
            url: m.url,
            httpMethod: m.httpMethod,
            expectedStatusCodes: m.expectedStatusCodes,
            expectedKeyword: m.expectedKeyword || '',
            followRedirects: m.followRedirects,
            intervalSeconds: m.intervalSeconds,
            timeoutMs: m.timeoutMs,
            failureThreshold: m.failureThreshold,
            latencyThresholdMs: m.latencyThresholdMs
          });
        },
        error: () => {
          this.toastService.error('Failed to load monitor details');
          this.router.navigate(['/monitors']);
        }
      });
    }
  }

  onSubmit(): void {
    if (this.form.invalid) return;

    this.submitting.set(true);
    this.errorMessage.set(null);

    const formVal = this.form.getRawValue();

    if (this.isEditMode() && this.monitorId) {
      this.monitorService.updateMonitor(this.monitorId, {
        name: formVal.name!,
        url: formVal.url!,
        httpMethod: formVal.httpMethod!,
        expectedStatusCodes: formVal.expectedStatusCodes!,
        expectedKeyword: formVal.expectedKeyword || undefined,
        followRedirects: formVal.followRedirects ?? true,
        intervalSeconds: formVal.intervalSeconds!,
        timeoutMs: formVal.timeoutMs!,
        failureThreshold: formVal.failureThreshold!,
        latencyThresholdMs: formVal.latencyThresholdMs!
      }).subscribe({
        next: () => {
          this.toastService.success('Monitor updated successfully');
          this.router.navigate(['/monitors', this.monitorId]);
        },
        error: err => {
          this.submitting.set(false);
          this.errorMessage.set(err.error?.detail || err.error?.message || 'Failed to update monitor');
        }
      });
    } else {
      this.monitorService.createMonitor({
        name: formVal.name!,
        url: formVal.url!,
        httpMethod: formVal.httpMethod!,
        expectedStatusCodes: formVal.expectedStatusCodes!,
        expectedKeyword: formVal.expectedKeyword || undefined,
        followRedirects: formVal.followRedirects ?? true,
        intervalSeconds: formVal.intervalSeconds!,
        timeoutMs: formVal.timeoutMs!,
        failureThreshold: formVal.failureThreshold!,
        latencyThresholdMs: formVal.latencyThresholdMs!
      }).subscribe({
        next: created => {
          this.toastService.success(`Monitor "${created.name}" created`);
          this.router.navigate(['/monitors', created.id]);
        },
        error: err => {
          this.submitting.set(false);
          this.errorMessage.set(err.error?.detail || err.error?.message || 'Failed to create monitor');
        }
      });
    }
  }
}
