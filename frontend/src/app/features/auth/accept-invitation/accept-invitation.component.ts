import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { InvitationInfo } from '../../../core/models/auth.model';

@Component({
  selector: 'app-accept-invitation',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div class="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div class="inline-flex w-12 h-12 rounded-xl bg-primary-600 items-center justify-center text-white font-bold text-2xl shadow-md mb-3">
          D
        </div>
        <h2 class="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
          Dev<span class="text-primary-600 dark:text-primary-500">Pulse</span>
        </h2>
        <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Accept your team invitation and complete account setup
        </p>
      </div>

      <div class="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div class="bg-white dark:bg-gray-800 py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-gray-200 dark:border-gray-700">
          @if (isVerifying()) {
            <div class="text-center py-8 text-gray-500 dark:text-gray-400">
              <span class="inline-block animate-spin mr-2 text-xl">&#9696;</span> Verifying invitation token...
            </div>
          } @else if (tokenError()) {
            <div class="p-4 text-sm text-red-800 rounded-lg bg-red-50 dark:bg-gray-700 dark:text-red-400 border border-red-200 dark:border-red-800 text-center">
              <p class="font-semibold mb-1">Invalid or Expired Invitation</p>
              <p>{{ tokenError() }}</p>
              <a routerLink="/login" class="mt-4 inline-block font-medium text-primary-600 dark:text-primary-400 hover:underline">
                Return to Login
              </a>
            </div>
          } @else if (invitationInfo()) {
            <!-- Invitation Details -->
            <div class="mb-6 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600 text-sm">
              <div class="text-gray-500 dark:text-gray-400">Invited Email:</div>
              <div class="font-semibold text-gray-900 dark:text-white mb-2">{{ invitationInfo()?.email }}</div>
              <div class="text-gray-500 dark:text-gray-400">Assigned Role:</div>
              <div class="font-semibold text-primary-600 dark:text-primary-400">{{ invitationInfo()?.role }}</div>
            </div>

            @if (formError()) {
              <div class="mb-4 p-4 text-sm text-red-800 rounded-lg bg-red-50 dark:bg-gray-700 dark:text-red-400">
                {{ formError() }}
              </div>
            }

            <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="space-y-5">
              <div>
                <label for="displayName" class="block text-sm font-medium text-gray-700 dark:text-gray-300">Full Name / Display Name</label>
                <input
                  id="displayName"
                  type="text"
                  formControlName="displayName"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
                  placeholder="Alex Doe"
                />
              </div>

              <div>
                <label for="password" class="block text-sm font-medium text-gray-700 dark:text-gray-300">Create Password</label>
                <input
                  id="password"
                  type="password"
                  formControlName="password"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
                  placeholder="Min 12 chars, letters + digits"
                />
                <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Minimum 12 characters, at least one letter and one digit.
                </p>
              </div>

              <div>
                <label for="confirmPassword" class="block text-sm font-medium text-gray-700 dark:text-gray-300">Confirm Password</label>
                <input
                  id="confirmPassword"
                  type="password"
                  formControlName="confirmPassword"
                  class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
                />
              </div>

              <button
                type="submit"
                [disabled]="registerForm.invalid || isSubmitting()"
                class="w-full py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-4 focus:ring-primary-300 disabled:opacity-50"
              >
                @if (isSubmitting()) {
                  <span class="inline-block animate-spin mr-2">&#9696;</span> Activating account...
                } @else {
                  Activate Account
                }
              </button>
            </form>
          }
        </div>
      </div>
    </div>
  `
})
export class AcceptInvitationComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);

  readonly isVerifying = signal(true);
  readonly isSubmitting = signal(false);
  readonly tokenError = signal<string | null>(null);
  readonly formError = signal<string | null>(null);
  readonly invitationInfo = signal<InvitationInfo | null>(null);

  private rawToken: string = '';

  readonly registerForm = this.fb.group({
    displayName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    password: ['', [Validators.required, Validators.minLength(12), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)]],
    confirmPassword: ['', [Validators.required]]
  });

  ngOnInit(): void {
    const token = this.route.snapshot.queryParams['token'];
    if (!token) {
      this.isVerifying.set(false);
      this.tokenError.set('No invitation token provided in URL.');
      return;
    }
    this.rawToken = token;
    this.authService.getInvitationInfo(token).subscribe({
      next: (info) => {
        this.invitationInfo.set(info);
        this.isVerifying.set(false);
      },
      error: (err) => {
        this.isVerifying.set(false);
        this.tokenError.set(err?.error?.detail || 'This invitation link is invalid or has expired.');
      }
    });
  }

  onSubmit(): void {
    if (this.registerForm.invalid) return;

    const { displayName, password, confirmPassword } = this.registerForm.getRawValue();
    if (password !== confirmPassword) {
      this.formError.set('Passwords do not match');
      return;
    }

    this.isSubmitting.set(true);
    this.formError.set(null);

    this.authService.register({
      token: this.rawToken,
      displayName: displayName!,
      password: password!
    }).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.toastService.success('Account created successfully! Please sign in.');
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.formError.set(err?.error?.detail || 'Failed to complete registration');
      }
    });
  }
}
