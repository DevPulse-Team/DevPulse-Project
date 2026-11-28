import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { InvitationInfo } from '../../../core/models/auth.model';
import { toAppError } from '../../../core/models/problem.model';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('confirmPassword')?.value ? null : { mismatch: true };
}

@Component({
  selector: 'app-accept-invitation',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  template: `
    <main class="flex min-h-screen items-center justify-center px-5 py-12">
      <div class="w-full max-w-[24rem]">
        <div class="mb-8 flex items-center gap-2.5">
          <svg class="h-8 w-8" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" class="fill-primary-600 dark:fill-primary-500"/>
            <path d="M5 17h6l2.5-6 4 11 3-8 1.5 3H27" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span class="text-lg font-semibold text-gray-900 dark:text-white" style="letter-spacing:-0.02em">DevPulse</span>
        </div>

        @if (verifying()) {
          <div class="space-y-3" aria-busy="true"><div class="skeleton h-7 w-48"></div><div class="skeleton h-4 w-64"></div></div>
        } @else if (tokenError()) {
          <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">This invitation can't be used</h1>
          <p class="mt-2 text-sm text-gray-600 dark:text-gray-300">{{ tokenError() }}</p>
          <p class="mt-2 text-sm text-gray-600 dark:text-gray-300">Ask your administrator for a new link.</p>
          <a routerLink="/login" class="btn btn-secondary mt-6">Go to sign in</a>
        } @else if (info(); as inv) {
          <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">Create your account</h1>
          <p class="mt-1.5 text-sm text-gray-600 dark:text-gray-300">
            You were invited as {{ inv.role === 'ADMIN' ? 'an administrator' : 'a member' }} with <span class="font-medium text-gray-900 dark:text-white">{{ inv.email }}</span>.
            The link expires {{ inv.expiresAt | date: 'MMM d, HH:mm' }}.
          </p>

          @if (formError()) {
            <div class="mt-6 flex gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200" role="alert">
              <span class="signal-dot mt-1.5 bg-red-500" aria-hidden="true"></span>{{ formError() }}
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="mt-6 space-y-4" novalidate>
            <div>
              <label for="displayName" class="field-label">Your name</label>
              <input id="displayName" class="input" formControlName="displayName" autocomplete="name" maxlength="100" />
              @if (form.controls.displayName.invalid && form.controls.displayName.touched) { <p class="field-error">Enter a name of up to 100 characters.</p> }
            </div>
            <div>
              <label for="password" class="field-label">Password</label>
              <input id="password" type="password" class="input" formControlName="password" autocomplete="new-password" aria-describedby="pw-hint" />
              <p id="pw-hint" class="field-hint" [class.text-red-600!]="form.controls.password.invalid && form.controls.password.touched">At least 12 characters, with a letter and a digit.</p>
            </div>
            <div>
              <label for="confirmPassword" class="field-label">Confirm password</label>
              <input id="confirmPassword" type="password" class="input" formControlName="confirmPassword" autocomplete="new-password" />
              @if (form.hasError('mismatch') && form.controls.confirmPassword.touched) { <p class="field-error">The two passwords don't match.</p> }
            </div>
            <button type="submit" class="btn btn-primary h-10 w-full" [disabled]="submitting()">{{ submitting() ? 'Creating account…' : 'Create account' }}</button>
          </form>
        }
      </div>
    </main>
  `
})
export class AcceptInvitationComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly verifying = signal(true);
  readonly submitting = signal(false);
  readonly tokenError = signal<string | null>(null);
  readonly formError = signal<string | null>(null);
  readonly info = signal<InvitationInfo | null>(null);
  private token = '';

  readonly form = new FormGroup({
    displayName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(12), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)] }),
    confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] })
  }, { validators: [passwordsMatch] });

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.verifying.set(false);
      this.tokenError.set('The link is missing its invitation code.');
      return;
    }
    this.token = token;
    this.authService.getInvitationInfo(token).subscribe({
      next: info => {
        this.info.set(info);
        this.verifying.set(false);
      },
      error: err => {
        this.verifying.set(false);
        const e = toAppError(err);
        this.tokenError.set(e.status === 410 ? 'It has expired or was already used.' : 'It is not valid.');
      }
    });
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.submitting.set(true);
    this.formError.set(null);
    const { displayName, password } = this.form.getRawValue();
    this.authService.register({ token: this.token, displayName: displayName.trim(), password }).subscribe({
      next: () => {
        this.toastService.success('Account created. Sign in with your email and new password.');
        this.router.navigate(['/login']);
      },
      error: err => {
        this.submitting.set(false);
        const e = toAppError(err);
        this.formError.set(e.fieldErrors[0]?.message ?? e.message);
      }
    });
  }
}
