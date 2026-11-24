import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { User } from '../models/user.model';

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Invitation {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
  inviteLink?: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private http = inject(HttpClient);

  getMe(): Observable<User> {
    return this.http.get<User>('/api/v1/users/me');
  }

  updateProfile(displayName: string): Observable<User> {
    return this.http.patch<User>('/api/v1/users/me', { displayName });
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.post<void>('/api/v1/users/me/password', { currentPassword, newPassword });
  }

  listUsers(page = 0, size = 20, q?: string, role?: string, enabled?: boolean): Observable<PageResponse<User>> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());

    if (q) params = params.set('q', q);
    if (role) params = params.set('role', role);
    if (enabled !== undefined) params = params.set('enabled', enabled.toString());

    return this.http.get<PageResponse<User>>('/api/v1/users', { params });
  }

  adminUpdateUser(userId: string, data: { role?: string; enabled?: boolean }): Observable<User> {
    return this.http.patch<User>(`/api/v1/users/${userId}`, data);
  }

  createInvitation(email: string, role: string): Observable<Invitation> {
    return this.http.post<Invitation>('/api/v1/users/invitations', { email, role });
  }

  listInvitations(): Observable<Invitation[]> {
    return this.http.get<Invitation[]>('/api/v1/users/invitations');
  }

  revokeInvitation(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/users/invitations/${id}`);
  }
}
