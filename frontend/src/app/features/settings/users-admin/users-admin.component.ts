import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { UserService, Invitation } from '../../../core/services/user.service';
import { ToastService } from '../../../core/services/toast.service';
import { User } from '../../../core/models/user.model';
import { ModalComponent } from '../../../shared/components/modal/modal.component';

@Component({
  selector: 'app-users-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ModalComponent],
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white">Users &amp; Team Management</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400">Manage registered team members, roles, and pending invitations</p>
        </div>
        <button
          type="button"
          (click)="openInviteModal()"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-300 dark:focus:ring-primary-800 transition-colors"
        >
          + Invite User
        </button>
      </div>

      <!-- Users Table -->
      <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div class="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
          <input
            type="text"
            [value]="searchQuery()"
            (input)="onSearch($event)"
            placeholder="Search users..."
            class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-64 p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          />
        </div>

        <table class="w-full text-sm text-left text-gray-500 dark:text-gray-400">
          <thead class="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
            <tr>
              <th scope="col" class="px-6 py-3">User</th>
              <th scope="col" class="px-6 py-3">Role</th>
              <th scope="col" class="px-6 py-3">Status</th>
              <th scope="col" class="px-6 py-3">Created</th>
              <th scope="col" class="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (user of users(); track user.id) {
              <tr class="bg-white border-b dark:bg-gray-800 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50">
                <td class="px-6 py-4 font-medium text-gray-900 dark:text-white">
                  <div>{{ user.displayName }}</div>
                  <div class="text-xs text-gray-400 font-normal">{{ user.email }}</div>
                </td>
                <td class="px-6 py-4">
                  <span
                    [class]="user.role === 'ADMIN' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300' : 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300'"
                    class="px-2.5 py-0.5 rounded-full text-xs font-semibold"
                  >
                    {{ user.role }}
                  </span>
                </td>
                <td class="px-6 py-4">
                  <span
                    [class]="user.enabled ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'"
                    class="px-2.5 py-0.5 rounded-full text-xs font-medium"
                  >
                    {{ user.enabled ? 'Active' : 'Disabled' }}
                  </span>
                </td>
                <td class="px-6 py-4 text-xs">
                  {{ user.createdAt | date:'shortDate' }}
                </td>
                <td class="px-6 py-4 text-right space-x-2">
                  <button
                    type="button"
                    (click)="toggleRole(user)"
                    class="font-medium text-primary-600 dark:text-primary-400 hover:underline text-xs"
                  >
                    Make {{ user.role === 'ADMIN' ? 'USER' : 'ADMIN' }}
                  </button>
                  <button
                    type="button"
                    (click)="toggleEnabled(user)"
                    [class]="user.enabled ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'"
                    class="font-medium hover:underline text-xs"
                  >
                    {{ user.enabled ? 'Disable' : 'Enable' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="px-6 py-8 text-center text-gray-400">
                  No users found
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Pending Invitations -->
      <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 space-y-4">
        <h4 class="text-md font-semibold text-gray-900 dark:text-white">Pending Invitations</h4>
        @if (invitations().length === 0) {
          <p class="text-sm text-gray-400">No pending invitations.</p>
        } @else {
          <div class="divide-y divide-gray-200 dark:divide-gray-700">
            @for (inv of invitations(); track inv.id) {
              <div class="py-3 flex items-center justify-between text-sm">
                <div>
                  <span class="font-medium text-gray-900 dark:text-white">{{ inv.email }}</span>
                  <span class="ms-2 px-2 py-0.5 rounded text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">{{ inv.role }}</span>
                  <div class="text-xs text-gray-400">Expires: {{ inv.expiresAt | date:'short' }}</div>
                </div>
                <button
                  type="button"
                  (click)="revokeInvitation(inv.id)"
                  class="text-xs text-red-600 hover:text-red-800 dark:text-red-400"
                >
                  Revoke
                </button>
              </div>
            }
          </div>
        }
      </div>

      <!-- Invite Modal -->
      <app-modal
        [isOpen]="isInviteModalOpen()"
        title="Invite New Team Member"
        [showFooter]="true"
        (closed)="closeInviteModal()"
      >
        <form [formGroup]="inviteForm" class="space-y-4">
          @if (createdInviteLink()) {
            <div class="p-4 bg-green-50 dark:bg-green-900/30 rounded-lg border border-green-200 dark:border-green-800 text-sm">
              <p class="font-semibold text-green-800 dark:text-green-300 mb-1">Invitation Created!</p>
              <p class="text-xs text-green-700 dark:text-green-400 mb-2">Share this onboarding link with the user:</p>
              <input
                type="text"
                readonly
                [value]="createdInviteLink()"
                class="w-full text-xs p-2 bg-white dark:bg-gray-800 border rounded"
              />
            </div>
          } @else {
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">User Email</label>
              <input
                type="email"
                formControlName="email"
                placeholder="colleague@company.com"
                class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">Role</label>
              <select
                formControlName="role"
                class="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              >
                <option value="USER">USER (Regular Access)</option>
                <option value="ADMIN">ADMIN (Full Administrative Access)</option>
              </select>
            </div>
          }
        </form>

        <div footer>
          @if (!createdInviteLink()) {
            <button
              type="button"
              (click)="submitInvite()"
              [disabled]="inviteForm.invalid"
              class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              Send Invitation
            </button>
          } @else {
            <button
              type="button"
              (click)="closeInviteModal()"
              class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 dark:bg-gray-700 dark:text-white rounded-lg hover:bg-gray-200"
            >
              Done
            </button>
          }
        </div>
      </app-modal>
    </div>
  `
})
export class UsersAdminComponent implements OnInit {
  private userService = inject(UserService);
  private toastService = inject(ToastService);
  private fb = inject(FormBuilder);

  readonly users = signal<User[]>([]);
  readonly invitations = signal<Invitation[]>([]);
  readonly searchQuery = signal('');
  readonly isInviteModalOpen = signal(false);
  readonly createdInviteLink = signal<string | null>(null);

  readonly inviteForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    role: ['USER', [Validators.required]]
  });

  ngOnInit(): void {
    this.loadUsers();
    this.loadInvitations();
  }

  loadUsers(): void {
    this.userService.listUsers(0, 50, this.searchQuery()).subscribe({
      next: (res) => this.users.set(res.content),
      error: () => this.toastService.error('Failed to load users')
    });
  }

  loadInvitations(): void {
    this.userService.listInvitations().subscribe({
      next: (res) => this.invitations.set(res),
      error: () => this.toastService.error('Failed to load invitations')
    });
  }

  onSearch(event: Event): void {
    const query = (event.target as HTMLInputElement).value;
    this.searchQuery.set(query);
    this.loadUsers();
  }

  toggleRole(user: User): void {
    const newRole = user.role === 'ADMIN' ? 'USER' : 'ADMIN';
    this.userService.adminUpdateUser(user.id, { role: newRole }).subscribe({
      next: (updated) => {
        this.toastService.success(`Role updated for ${updated.displayName}`);
        this.loadUsers();
      },
      error: (err) => this.toastService.error(err?.error?.detail || 'Failed to update user role')
    });
  }

  toggleEnabled(user: User): void {
    const newEnabled = !user.enabled;
    this.userService.adminUpdateUser(user.id, { enabled: newEnabled }).subscribe({
      next: (updated) => {
        this.toastService.success(`Account ${updated.enabled ? 'enabled' : 'disabled'}`);
        this.loadUsers();
      },
      error: (err) => this.toastService.error(err?.error?.detail || 'Failed to update account status')
    });
  }

  openInviteModal(): void {
    this.createdInviteLink.set(null);
    this.inviteForm.reset({ email: '', role: 'USER' });
    this.isInviteModalOpen.set(true);
  }

  closeInviteModal(): void {
    this.isInviteModalOpen.set(false);
    this.createdInviteLink.set(null);
  }

  submitInvite(): void {
    if (this.inviteForm.invalid) return;
    const { email, role } = this.inviteForm.getRawValue();

    this.userService.createInvitation(email!, role!).subscribe({
      next: (res) => {
        this.createdInviteLink.set(res.inviteLink || 'Invitation created');
        this.toastService.success('Invitation generated');
        this.loadInvitations();
      },
      error: (err) => this.toastService.error(err?.error?.detail || 'Failed to generate invitation')
    });
  }

  revokeInvitation(id: string): void {
    this.userService.revokeInvitation(id).subscribe({
      next: () => {
        this.toastService.success('Invitation revoked');
        this.loadInvitations();
      },
      error: () => this.toastService.error('Failed to revoke invitation')
    });
  }
}
