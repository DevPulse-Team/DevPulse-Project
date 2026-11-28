import { HttpErrorResponse } from '@angular/common/http';

/** RFC 9457 problem details, normalized for the UI. */
export interface AppError {
  status: number;
  code: string;
  message: string;
  traceId?: string;
  fieldErrors: { field: string; message: string }[];
}

export function toAppError(error: unknown): AppError {
  if (error instanceof HttpErrorResponse) {
    const body = error.error && typeof error.error === 'object' ? error.error : {};
    return {
      status: error.status,
      code: body.code ?? (error.status === 0 ? 'NETWORK_ERROR' : 'UNKNOWN_ERROR'),
      message: body.detail ?? body.title ?? (error.status === 0 ? 'The server could not be reached.' : 'The request failed.'),
      traceId: body.traceId,
      fieldErrors: Array.isArray(body.errors) ? body.errors : []
    };
  }
  return { status: 0, code: 'UNKNOWN_ERROR', message: 'Something went wrong.', fieldErrors: [] };
}
