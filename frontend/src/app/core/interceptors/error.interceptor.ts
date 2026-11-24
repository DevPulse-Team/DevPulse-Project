import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toastService = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Do not toast for 401 on login or silent refresh
      const isAuthCheck = req.url.includes('/api/v1/auth/refresh') || req.url.includes('/api/v1/auth/login');

      if (!isAuthCheck && error.status >= 400) {
        let message = 'An unexpected error occurred';
        let title = 'Error';

        if (error.error && typeof error.error === 'object') {
          if (error.error.detail) {
            message = error.error.detail;
          } else if (error.error.message) {
            message = error.error.message;
          }
          if (error.error.title) {
            title = error.error.title;
          }
        } else if (typeof error.error === 'string') {
          message = error.error;
        }

        toastService.error(message, title);
      }

      return throwError(() => error);
    })
  );
};
