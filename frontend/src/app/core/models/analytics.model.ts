/** Percentages and latencies are null when no check was recorded for the period. */
export interface AnalyticsSummary {
  totalMonitors: number;
  up: number;
  down: number;
  degraded: number;
  unknown: number;
  globalUptimePct: number | null;
  activeIncidents: number;
  checksCount: number;
  avgLatencyMs: number | null;
  p50LatencyMs: number | null;
  p95LatencyMs: number | null;
  p99LatencyMs: number | null;
  errorRatePct: number | null;
}

export interface AvailabilityPoint {
  bucketStart: string;
  availabilityPct: number | null;
  totalChecks: number;
}

export interface LatencyPoint {
  bucketStart: string;
  avgMs: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  maxMs: number | null;
}

export interface ErrorRatePoint {
  bucketStart: string;
  errorRatePct: number | null;
  failedChecks: number;
  totalChecks: number;
}

export interface SlowestMonitor {
  monitorId: string;
  name: string;
  p95Ms: number | null;
  avgMs: number | null;
  checksCount: number;
}
