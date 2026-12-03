import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, catchError, of, map,finalize, shareReplay } from 'rxjs';
import { User, UserRole } from '../models/user.model';
import { AuthResponse, LoginRequest, AcceptInvitationRequest, InvitationInfo } from '../models/auth.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  // In-memory access token only! Never persisted to localStorage or sessionStorage.
  private accessTokenSignal = signal<string | null>(null);
  private refreshRequest$: Observable<AuthResponse | null> | null = null;
  readonly currentUser = signal<User | null>(null);

  readonly isAuthenticated = computed(() => !!this.accessTokenSignal() && !!this.currentUser());
  readonly isAdmin = computed(() => this.currentUser()?.role === 'ADMIN');

  getAccessToken(): string | null {
    return this.accessTokenSignal();
  }

  setAccessToken(token: string | null): void {
    this.accessTokenSignal.set(token);
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/v1/auth/login', credentials).pipe(
      tap(res => {
        this.accessTokenSignal.set(res.accessToken);
        this.currentUser.set(res.user);
      })
    );
  }

  refreshToken(): Observable<AuthResponse | null> {
  if (!this.refreshRequest$) {
    this.refreshRequest$ = this.http.post<AuthResponse>('/api/v1/auth/refresh', {}).pipe(
      tap(res => {
        this.accessTokenSignal.set(res.accessToken);
        this.currentUser.set(res.user);
      }),
      catchError(() => {
        this.clearSession();
        return of(null);
      }),
      finalize(() => {
        this.refreshRequest$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );
  }

  return this.refreshRequest$;
}

  logout(): Observable<void> {
    return this.http.post<void>('/api/v1/auth/logout', {}).pipe(
      tap(() => {
        this.clearSession();
        this.router.navigate(['/login']);
      }),
      catchError(() => {
        this.clearSession();
        this.router.navigate(['/login']);
        return of(void 0);
      })
    );
  }

  getInvitationInfo(token: string): Observable<InvitationInfo> {
    return this.http.get<InvitationInfo>(`/api/v1/auth/invitations/${encodeURIComponent(token)}`);
  }

  register(request: AcceptInvitationRequest): Observable<User> {
    return this.http.post<User>('/api/v1/auth/register', request);
  }

  clearSession(): void {
    this.accessTokenSignal.set(null);
    this.currentUser.set(null);
  }
}
