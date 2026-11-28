import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';

/**
 * Raises a toast for errors the calling component cannot be expected to present inline.
 * - 401 is handled by the auth interceptor (silent refresh), never toasted.
 * - 400/422 carrying field errors are mapped onto form controls by the form itself.
 */
/** Codes that forms present next to the relevant control rather than as a toast. */
const INLINE_CODES = new Set(['VALIDATION_FAILED', 'URL_NOT_ALLOWED', 'MONITOR_NAME_EXISTS', 'OPTIMISTIC_LOCK_CONFLICT', 'EMAIL_ALREADY_REGISTERED']);

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toastService = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthCall = req.url.includes('/api/v1/auth/');
      const body = error.error && typeof error.error === 'object' ? error.error : null;
      const hasFieldErrors = Array.isArray(body?.errors) && body.errors.length > 0;
      const shownInline = hasFieldErrors || INLINE_CODES.has(body?.code);

      if (!isAuthCall && error.status !== 401 && !shownInline) {
        if (error.status === 0) {
          toastService.error('The server could not be reached. Check your connection and try again.', 'Connection problem');
        } else {
          const message = body?.detail ?? body?.message ?? 'Something went wrong on the server.';
          const title = body?.title ?? 'Request failed';
          const withRef = body?.traceId && !String(message).includes(body.traceId) ? `${message} (ref ${body.traceId})` : message;
          toastService.error(withRef, title);
        }
      }

      return throwError(() => error);
    })
  );
};
