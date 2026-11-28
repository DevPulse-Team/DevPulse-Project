import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, debounceTime } from 'rxjs';
import { UserService, Invitation } from '../../../core/services/user.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { User } from '../../../core/models/user.model';
import { toAppError } from '../../../core/models/problem.model';
import { ModalComponent } from '../../../shared/components/modal/modal.component';

interface PendingChange {
  user: User;
  patch: { role?: 'ADMIN' | 'USER'; enabled?: boolean };
  title: string;
  body: string;
  confirm: string;
}

@Component({
  selector: 'app-users-admin',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule, ModalComponent],
  template: `
    <section class="panel overflow-hidden">
      <div class="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="panel-title">People</h2>
          <p class="text-sm text-gray-500 dark:text-gray-400">Accounts are created by invitation only.</p>
        </div>
        <div class="flex gap-2">
          <label for="user-search" class="sr-only">Search people</label>
          <input id="user-search" type="search" class="input h-9 w-52" placeholder="Name or email" (input)="search$.next($any($event.target).value)" />
          <button type="button" class="btn btn-primary" (click)="openInvite()">Invite</button>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead><tr><th scope="col">Person</th><th scope="col">Role</th><th scope="col">Access</th><th scope="col">Last sign-in</th><th scope="col" class="text-right"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            @for (u of users(); track u.id) {
              <tr>
                <td>
                  <p class="font-medium text-gray-900 dark:text-white">{{ u.displayName }}@if (isSelf(u)) {<span class="ml-1.5 text-xs font-normal text-gray-500 dark:text-gray-400">you</span>}</p>
                  <p class="text-xs text-gray-500 dark:text-gray-400">{{ u.email }}</p>
                </td>
                <td>{{ u.role === 'ADMIN' ? 'Administrator' : 'Member' }}</td>
                <td>
                  <span class="inline-flex items-center gap-1.5"><span class="signal-dot" [class]="u.enabled ? 'bg-green-500' : 'bg-gray-400'" aria-hidden="true"></span>{{ u.enabled ? 'Active' : 'Disabled' }}</span>
                </td>
                <td class="whitespace-nowrap text-gray-500 dark:text-gray-400">{{ u.lastLoginAt ? (u.lastLoginAt | date: 'MMM d, y') : 'Never' }}</td>
                <td class="whitespace-nowrap text-right">
                  @if (!isSelf(u)) {
                    <div class="inline-flex gap-1.5">
                      <button type="button" class="btn btn-ghost btn-sm" (click)="askRole(u)">{{ u.role === 'ADMIN' ? 'Make member' : 'Make administrator' }}</button>
                      <button type="button" class="btn btn-ghost btn-sm" [class.text-red-700!]="u.enabled" (click)="askEnabled(u)">{{ u.enabled ? 'Disable' : 'Enable' }}</button>
                    </div>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="py-8 text-center text-gray-500 dark:text-gray-400">No one matches this search.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel mt-6 overflow-hidden" aria-labelledby="invites-title">
      <div class="panel-head"><h2 id="invites-title" class="panel-title">Pending invitations</h2></div>
      @if (invitations().length === 0) {
        <p class="px-5 pb-5 text-sm text-gray-500 dark:text-gray-400">No invitations are waiting to be accepted.</p>
      } @else {
        <ul class="divide-y divide-gray-100 dark:divide-gray-700/60">
          @for (inv of invitations(); track inv.id) {
            <li class="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <div>
                <p class="text-gray-900 dark:text-white">{{ inv.email }}</p>
                <p class="text-xs text-gray-500 dark:text-gray-400">{{ inv.role === 'ADMIN' ? 'Administrator' : 'Member' }}, expires {{ inv.expiresAt | date: 'MMM d, HH:mm' }}</p>
              </div>
              <button type="button" class="btn btn-ghost btn-sm text-red-700! dark:text-red-300!" (click)="revoke(inv)">Revoke</button>
            </li>
          }
        </ul>
      }
    </section>

    <app-modal [isOpen]="inviteOpen()" [title]="inviteLink() ? 'Invitation ready' : 'Invite someone'" [showFooter]="true" (closed)="inviteOpen.set(false)">
      @if (inviteLink(); as link) {
        <p>Send this link to {{ inviteForm.controls.email.value }}. It works once and expires in 7 days. It won't be shown again.</p>
        <div class="flex gap-2">
          <label for="invite-link" class="sr-only">Invitation link</label>
          <input id="invite-link" class="input h-9 flex-1 text-xs" readonly [value]="link" (focus)="$any($event.target).select()" />
          <button type="button" class="btn btn-secondary btn-sm h-9" (click)="copy(link)">{{ copied() ? 'Copied' : 'Copy' }}</button>
        </div>
      } @else {
        <form [formGroup]="inviteForm" (ngSubmit)="submitInvite()" id="invite-form" class="space-y-4" novalidate>
          <div>
            <label for="invite-email" class="field-label">Email</label>
            <input id="invite-email" type="email" class="input" formControlName="email" placeholder="colleague@company.com" />
            @if (inviteError()) {
              <p class="field-error">{{ inviteError() }}</p>
            } @else if (inviteForm.controls.email.invalid && inviteForm.controls.email.touched) {
              <p class="field-error">Enter a valid email address.</p>
            }
          </div>
          <fieldset>
            <legend class="field-label">Role</legend>
            <div class="space-y-2">
              <label class="flex items-start gap-2.5"><input type="radio" class="mt-1 accent-primary-600" formControlName="role" value="USER" /><span><span class="font-medium text-gray-800 dark:text-gray-200">Member</span><span class="block text-gray-500 dark:text-gray-400">Manages their own monitors.</span></span></label>
              <label class="flex items-start gap-2.5"><input type="radio" class="mt-1 accent-primary-600" formControlName="role" value="ADMIN" /><span><span class="font-medium text-gray-800 dark:text-gray-200">Administrator</span><span class="block text-gray-500 dark:text-gray-400">Also manages people and system limits.</span></span></label>
            </div>
          </fieldset>
        </form>
      }
      <ng-container footer>
        @if (inviteLink()) {
          <button type="button" class="btn btn-primary" (click)="inviteOpen.set(false)">Done</button>
        } @else {
          <button type="button" class="btn btn-ghost" (click)="inviteOpen.set(false)">Cancel</button>
          <button type="submit" form="invite-form" class="btn btn-primary" [disabled]="busy()">{{ busy() ? 'Creating…' : 'Create invitation' }}</button>
        }
      </ng-container>
    </app-modal>

    <app-modal [isOpen]="!!pending()" [title]="pending()?.title ?? ''" [showFooter]="true" (closed)="pending.set(null)">
      <p>{{ pending()?.body }}</p>
      <ng-container footer>
        <button type="button" class="btn btn-ghost" (click)="pending.set(null)">Cancel</button>
        <button type="button" class="btn" [class]="pending()?.patch?.enabled === false ? 'btn-danger' : 'btn-primary'" [disabled]="busy()" (click)="applyPending()">{{ pending()?.confirm }}</button>
      </ng-container>
    </app-modal>
  `
})
export class UsersAdminComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly users = signal<User[]>([]);
  readonly invitations = signal<Invitation[]>([]);
  readonly inviteOpen = signal(false);
  readonly inviteLink = signal<string | null>(null);
  readonly inviteError = signal<string | null>(null);
  readonly copied = signal(false);
  readonly busy = signal(false);
  readonly pending = signal<PendingChange | null>(null);
  readonly search$ = new Subject<string>();
  private query = '';

  readonly inviteForm = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email, Validators.maxLength(254)] }),
    role: new FormControl<'USER' | 'ADMIN'>('USER', { nonNullable: true })
  });

  ngOnInit(): void {
    this.loadUsers();
    this.loadInvitations();
    this.search$.pipe(debounceTime(250)).subscribe(q => {
      this.query = q.trim();
      this.loadUsers();
    });
    this.inviteForm.controls.email.valueChanges.subscribe(() => this.inviteError.set(null));
  }

  isSelf(user: User): boolean {
    return user.id === this.authService.currentUser()?.id;
  }

  loadUsers(): void {
    this.userService.listUsers(0, 100, this.query).subscribe({ next: res => this.users.set(res.content), error: () => undefined });
  }

  loadInvitations(): void {
    this.userService.listInvitations().subscribe({ next: res => this.invitations.set(res), error: () => undefined });
  }

  askRole(user: User): void {
    const promote = user.role !== 'ADMIN';
    this.pending.set({
      user,
      patch: { role: promote ? 'ADMIN' : 'USER' },
      title: promote ? `Make ${user.displayName} an administrator?` : `Make ${user.displayName} a member?`,
      body: promote
        ? 'Administrators can invite people, change roles and edit system limits. They still cannot change other people’s monitors.'
        : 'They lose access to people management and system limits, and are signed out of other sessions.',
      confirm: promote ? 'Make administrator' : 'Make member'
    });
  }

  askEnabled(user: User): void {
    const disable = user.enabled;
    this.pending.set({
      user,
      patch: { enabled: !disable },
      title: disable ? `Disable ${user.displayName}?` : `Enable ${user.displayName}?`,
      body: disable
        ? 'They are signed out everywhere and can no longer sign in. Their monitors keep running.'
        : 'They can sign in again with their existing password.',
      confirm: disable ? 'Disable account' : 'Enable account'
    });
  }

  applyPending(): void {
    const change = this.pending();
    if (!change) return;
    this.busy.set(true);
    this.userService.adminUpdateUser(change.user.id, change.patch).subscribe({
      next: updated => {
        this.busy.set(false);
        this.pending.set(null);
        this.toastService.success(`${updated.displayName} updated`);
        this.loadUsers();
      },
      error: () => {
        this.busy.set(false);
        this.pending.set(null);
      }
    });
  }

  openInvite(): void {
    this.inviteLink.set(null);
    this.inviteError.set(null);
    this.copied.set(false);
    this.inviteForm.reset({ email: '', role: 'USER' });
    this.inviteOpen.set(true);
  }

  submitInvite(): void {
    this.inviteForm.markAllAsTouched();
    if (this.inviteForm.invalid) return;
    this.busy.set(true);
    const { email, role } = this.inviteForm.getRawValue();
    this.userService.createInvitation(email.trim(), role).subscribe({
      next: res => {
        this.busy.set(false);
        this.inviteLink.set(res.inviteLink ?? null);
        this.loadInvitations();
      },
      error: err => {
        this.busy.set(false);
        const e = toAppError(err);
        this.inviteError.set(e.code === 'EMAIL_ALREADY_REGISTERED'
          ? 'This email already has an account or a pending invitation.'
          : e.fieldErrors[0]?.message ?? e.message);
      }
    });
  }

  copy(link: string): void {
    navigator.clipboard?.writeText(link).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    }).catch(() => undefined);
  }

  revoke(inv: Invitation): void {
    this.userService.revokeInvitation(inv.id).subscribe({
      next: () => {
        this.toastService.success(`Invitation for ${inv.email} revoked`);
        this.loadInvitations();
      },
      error: () => undefined
    });
  }
}
