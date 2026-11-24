export type CheckStatus = 'UP' | 'DEGRADED' | 'DOWN';

export type ErrorType =
  | 'TIMEOUT'
  | 'CONNECTION_REFUSED'
  | 'DNS_FAILURE'
  | 'SSL_ERROR'
  | 'NETWORK_ERROR'
  | 'TOO_MANY_REDIRECTS'
  | 'UNEXPECTED_STATUS'
  | 'KEYWORD_MISSING'
  | 'BLOCKED_TARGET';

export interface CheckResult {
  id: number;
  checkedAt: string;
  status: CheckStatus;
  httpStatus: number | null;
  latencyMs: number | null;
  errorType: ErrorType | null;
  errorMessage: string | null;
  redirectCount: number;
}

export interface CheckFilterParams {
  from?: string;
  to?: string;
  status?: CheckStatus;
  page?: number;
  size?: number;
  sort?: string;
}
