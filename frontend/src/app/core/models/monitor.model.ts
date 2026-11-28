export type MonitorStatus = 'UP' | 'DOWN' | 'DEGRADED' | 'UNKNOWN';
export type HttpMethod = 'GET' | 'HEAD';

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface MonitorSummary {
  id: string;
  ownerId: string;
  name: string;
  url: string;
  status: MonitorStatus;
  enabled: boolean;
  intervalSeconds: number;
  lastCheckedAt: string | null;
  lastLatencyMs: number | null;
  lastHttpStatus: number | null;
  uptime24hPct: number | null;
}

export interface Monitor {
  id: string;
  ownerId: string;
  name: string;
  url: string;
  httpMethod: HttpMethod;
  expectedStatusCodes: string;
  expectedKeyword: string | null;
  followRedirects: boolean;
  intervalSeconds: number;
  timeoutMs: number;
  failureThreshold: number;
  latencyThresholdMs: number;
  enabled: boolean;
  status: MonitorStatus;
  statusChangedAt: string | null;
  consecutiveFailures: number;
  lastCheckedAt: string | null;
  lastLatencyMs: number | null;
  lastHttpStatus: number | null;
  lastErrorType: string | null;
  nextCheckAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface CreateMonitorRequest {
  name: string;
  url: string;
  httpMethod: HttpMethod;
  expectedStatusCodes?: string;
  expectedKeyword?: string;
  followRedirects?: boolean;
  intervalSeconds?: number;
  timeoutMs?: number;
  failureThreshold?: number;
  latencyThresholdMs?: number;
}

export interface UpdateMonitorRequest {
  name: string;
  url: string;
  httpMethod: HttpMethod;
  expectedStatusCodes: string;
  expectedKeyword?: string;
  followRedirects?: boolean;
  intervalSeconds: number;
  timeoutMs: number;
  failureThreshold: number;
  latencyThresholdMs: number;
  version: number;
}
