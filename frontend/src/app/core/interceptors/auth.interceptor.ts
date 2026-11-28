import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** One refresh in flight at a time; concurrent 401s share it (single-flight). */
let refreshInFlight: Observable<string> | null = null;

const isAuthEndpoint = (url: string) => url.includes('/api/v1/auth/');

const withBearer = (req: HttpRequest<unknown>, token: string) =>
  req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.getAccessToken();

  const outgoing = token && !isAuthEndpoint(req.url) ? withBearer(req, token) : req;

  return next(outgoing).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401 || isAuthEndpoint(req.url)) {
        return throwError(() => error);
      }

      if (!refreshInFlight) {
        refreshInFlight = authService.refreshToken().pipe(
          map(res => {
            if (!res) {
              throw error;
            }
            return res.accessToken;
          }),
          finalize(() => (refreshInFlight = null)),
          shareReplay({ bufferSize: 1, refCount: false })
        );
      }

      return refreshInFlight.pipe(
        switchMap(newToken => next(withBearer(req, newToken))),
        catchError(refreshError => {
          authService.clearSession();
          router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
          return throwError(() => refreshError);
        })
      );
    })
  );
};
