import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <main class="flex min-h-screen items-center justify-center px-5 py-12">
      <div class="w-full max-w-[22rem]">
        <div class="mb-8 flex items-center gap-2.5">
          <svg class="h-8 w-8" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" class="fill-primary-600 dark:fill-primary-500"/>
            <path d="M5 17h6l2.5-6 4 11 3-8 1.5 3H27" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span class="text-lg font-semibold text-gray-900 dark:text-white" style="letter-spacing:-0.02em">DevPulse</span>
        </div>

        <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">Sign in</h1>
        <p class="mt-1.5 text-sm text-gray-600 dark:text-gray-400">Use the email your administrator invited.</p>

        @if (errorMessage()) {
          <div class="mt-6 flex gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200" role="alert">
            <span class="signal-dot mt-1.5 bg-red-500" aria-hidden="true"></span>{{ errorMessage() }}
          </div>
        }

        <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="mt-6 space-y-4" novalidate>
          <div>
            <label for="email" class="field-label">Email</label>
            <input id="email" type="email" formControlName="email" autocomplete="email" class="input" placeholder="you@company.com"
                   [attr.aria-invalid]="loginForm.get('email')?.touched && loginForm.get('email')?.invalid" aria-describedby="email-error" />
            @if (loginForm.get('email')?.touched && loginForm.get('email')?.invalid) {
              <p id="email-error" class="field-error">Enter the email address you were invited with.</p>
            }
          </div>
          <div>
            <label for="password" class="field-label">Password</label>
            <input id="password" type="password" formControlName="password" autocomplete="current-password" class="input"
                   [attr.aria-invalid]="loginForm.get('password')?.touched && loginForm.get('password')?.invalid" aria-describedby="password-error" />
            @if (loginForm.get('password')?.touched && loginForm.get('password')?.invalid) {
              <p id="password-error" class="field-error">Enter your password.</p>
            }
          </div>
          <button type="submit" [disabled]="loginForm.invalid || isLoading()" class="btn btn-primary h-10 w-full">
            {{ isLoading() ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>

        <p class="mt-8 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          New accounts are created by invitation. If you need access, ask an administrator to invite you.
        </p>
      </div>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  onSubmit(): void {
    if (this.loginForm.invalid) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.loginForm.getRawValue();
    this.authService.login({ email: email!, password: password! }).subscribe({
      next: () => {
        this.isLoading.set(false);
        const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err?.error?.detail || 'Invalid email or password');
      }
    });
  }
}
