import { Severity, Alert } from './alert.model';
import { Recommendation } from './recommendation.model';

export type IncidentStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';

export type IncidentCause =
  | 'HTTP_500'
  | 'HTTP_503'
  | 'HTTP_ERROR'
  | 'TIMEOUT'
  | 'CONNECTION_ERROR'
  | 'KEYWORD_MISSING'
  | 'BLOCKED_TARGET'
  | 'HIGH_LATENCY'
  | 'HIGH_ERROR_RATE';

export type ResolutionType = 'AUTO' | 'MANUAL';

export type IncidentEventType =
  | 'CREATED'
  | 'ALERT_ATTACHED'
  | 'ACKNOWLEDGED'
  | 'RESOLVED'
  | 'RECOMMENDATION_ATTACHED';

export interface Incident {
  id: string;
  monitorId: string;
  monitorName: string;
  title: string;
  description?: string;
  severity: Severity;
  status: IncidentStatus;
  cause: IncidentCause;
  startedAt: string;
  acknowledgedAt?: string | null;
  acknowledgedBy?: string | null;
  resolvedAt?: string | null;
  resolutionType?: ResolutionType | null;
  durationSeconds?: number | null;
}

export interface IncidentEvent {
  id: number;
  eventType: IncidentEventType;
  actorId?: string;
  message?: string;
  createdAt: string;
}

export interface IncidentDetail {
  id: string;
  monitorId: string;
  monitorName: string;
  title: string;
  description?: string;
  severity: Severity;
  status: IncidentStatus;
  cause: IncidentCause;
  startedAt: string;
  acknowledgedAt?: string | null;
  acknowledgedBy?: string | null;
  resolvedAt?: string | null;
  resolutionType?: ResolutionType | null;
  durationSeconds?: number | null;
  alerts: Alert[];
  recommendations: Recommendation[];
  timeline: IncidentEvent[];
}
