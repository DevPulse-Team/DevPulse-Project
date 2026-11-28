import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlertRule, Severity, UpdateAlertRuleRequest } from '../../../core/models/alert.model';

const RULE_COPY: Record<string, { name: string; describe: (r: AlertRule) => string; unit: string }> = {
  CONSECUTIVE_FAILURES: {
    name: 'Consecutive failures',
    describe: () => 'Fires when the monitor reaches its failure threshold and is marked down.',
    unit: ''
  },
  HIGH_LATENCY_P95: {
    name: 'Slow responses',
    describe: r => `Fires when P95 latency over ${r.windowMinutes ?? '—'} min exceeds ${r.thresholdValue ?? '—'} ms.`,
    unit: 'ms'
  },
  HIGH_ERROR_RATE: {
    name: 'Error rate',
    describe: r => `Fires when more than ${r.thresholdValue ?? '—'}% of checks fail over ${r.windowMinutes ?? '—'} min.`,
    unit: '%'
  }
};

/** One alert rule: read view with an enable switch, plus an inline editor bounded like the server. */
@Component({
  selector: 'app-alert-rule-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    @let r = rule();
    <article class="panel flex flex-col p-5">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="text-[0.9375rem] font-semibold text-gray-900 dark:text-white">{{ copy().name }}</h3>
          <p class="mt-1 text-sm text-gray-600 dark:text-gray-300">{{ copy().describe(r) }}</p>
        </div>
        <button type="button" role="switch" [attr.aria-checked]="r.enabled" [disabled]="saving()"
                (click)="save({ enabled: !r.enabled })" [attr.aria-label]="(r.enabled ? 'Disable ' : 'Enable ') + copy().name"
                class="relative mt-0.5 inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors"
                [class]="r.enabled ? 'bg-primary-600 dark:bg-primary-500' : 'bg-gray-300 dark:bg-gray-600'">
          <span class="inline-block h-5 w-5 rounded-full bg-white shadow transition-transform" [style.transform]="r.enabled ? 'translateX(18px)' : 'translateX(2px)'"></span>
        </button>
      </div>

      @if (!editing()) {
        <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt class="text-gray-500 dark:text-gray-400">Severity</dt>
          <dd class="text-right font-medium" [class]="r.severity === 'CRITICAL' ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300'">{{ r.severity === 'CRITICAL' ? 'Critical' : 'Warning' }}</dd>
          @if (hasThreshold()) {
            <dt class="text-gray-500 dark:text-gray-400">Minimum samples</dt>
            <dd class="text-right text-gray-900 dark:text-white">{{ r.minSamples }}</dd>
          }
          <dt class="text-gray-500 dark:text-gray-400">Cooldown</dt>
          <dd class="text-right text-gray-900 dark:text-white">{{ r.cooldownSeconds }} s</dd>
        </dl>
        <div class="mt-auto pt-4">
          <button type="button" class="btn btn-ghost btn-sm -ml-2.5" (click)="startEdit()">Edit thresholds</button>
        </div>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" class="mt-4 space-y-3" novalidate>
          @if (hasThreshold()) {
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="field-label" [for]="id('threshold')">Threshold ({{ copy().unit }})</label>
                <input class="input h-9" type="number" min="0.01" step="any" [id]="id('threshold')" formControlName="thresholdValue" />
              </div>
              <div>
                <label class="field-label" [for]="id('window')">Window (min)</label>
                <input class="input h-9" type="number" min="1" max="1440" [id]="id('window')" formControlName="windowMinutes" />
              </div>
            </div>
            <div>
              <label class="field-label" [for]="id('samples')">Minimum samples</label>
              <input class="input h-9" type="number" min="1" [id]="id('samples')" formControlName="minSamples" />
            </div>
          }
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="field-label" [for]="id('severity')">Severity</label>
              <select class="input h-9" [id]="id('severity')" formControlName="severity">
                <option value="WARNING">Warning</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
            <div>
              <label class="field-label" [for]="id('cooldown')">Cooldown (s)</label>
              <input class="input h-9" type="number" min="0" max="86400" [id]="id('cooldown')" formControlName="cooldownSeconds" />
            </div>
          </div>
          @if (form.invalid && form.touched) {
            <p class="field-error">Threshold must be above 0, window 1 to 1440 minutes, samples at least 1, cooldown 0 to 86400 seconds.</p>
          }
          <div class="flex justify-end gap-2 pt-1">
            <button type="button" class="btn btn-ghost btn-sm" (click)="editing.set(false)">Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save rule' }}</button>
          </div>
        </form>
      }
    </article>
  `
})
export class AlertRuleCardComponent {
  readonly rule = input.required<AlertRule>();
  readonly saving = input(false);
  readonly update = output<UpdateAlertRuleRequest>();

  readonly editing = signal(false);

  readonly form = new FormGroup({
    thresholdValue: new FormControl<number | null>(null, [Validators.min(0.01)]),
    windowMinutes: new FormControl<number | null>(null, [Validators.min(1), Validators.max(1440)]),
    minSamples: new FormControl<number | null>(null, [Validators.min(1)]),
    severity: new FormControl<Severity>('WARNING', { nonNullable: true, validators: [Validators.required] }),
    cooldownSeconds: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(86400)] })
  });

  constructor() {
    // Leave edit mode once the parent hands back the saved rule.
    effect(() => {
      this.rule();
      this.editing.set(false);
    });
  }

  copy() {
    return RULE_COPY[this.rule().ruleType] ?? { name: this.rule().ruleType, describe: () => '', unit: '' };
  }

  hasThreshold(): boolean {
    return this.rule().ruleType !== 'CONSECUTIVE_FAILURES';
  }

  id(part: string): string {
    return `rule-${this.rule().id}-${part}`;
  }

  startEdit(): void {
    const r = this.rule();
    const thresholdValidators = this.hasThreshold() ? [Validators.required] : [];
    for (const key of ['thresholdValue', 'windowMinutes', 'minSamples'] as const) {
      this.form.controls[key].addValidators(thresholdValidators);
      this.form.controls[key].updateValueAndValidity();
    }
    this.form.reset({
      thresholdValue: r.thresholdValue ?? null,
      windowMinutes: r.windowMinutes ?? null,
      minSamples: r.minSamples ?? null,
      severity: r.severity,
      cooldownSeconds: r.cooldownSeconds
    });
    this.editing.set(true);
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.save({
      thresholdValue: this.hasThreshold() ? v.thresholdValue ?? undefined : undefined,
      windowMinutes: this.hasThreshold() ? v.windowMinutes ?? undefined : undefined,
      minSamples: this.hasThreshold() ? v.minSamples ?? undefined : undefined,
      severity: v.severity,
      cooldownSeconds: v.cooldownSeconds
    });
  }

  save(patch: Partial<UpdateAlertRuleRequest>): void {
    const r = this.rule();
    this.update.emit({
      thresholdValue: r.ruleType === 'CONSECUTIVE_FAILURES' ? undefined : r.thresholdValue,
      windowMinutes: r.ruleType === 'CONSECUTIVE_FAILURES' ? undefined : r.windowMinutes,
      minSamples: r.ruleType === 'CONSECUTIVE_FAILURES' ? undefined : r.minSamples,
      severity: r.severity,
      cooldownSeconds: r.cooldownSeconds,
      enabled: r.enabled,
      ...patch
    });
  }
}
