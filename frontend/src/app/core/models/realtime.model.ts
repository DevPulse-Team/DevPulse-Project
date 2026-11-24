export type RealtimeConnectionState = 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED';

export interface RealtimeEnvelope<T = any> {
  eventId: string;
  type: string;
  occurredAt: string;
  payload: T;
}

export interface MonitorStatusChangedPayload {
  monitorId: string;
  name: string;
  previousStatus: 'UP' | 'DOWN' | 'DEGRADED' | 'UNKNOWN';
  status: 'UP' | 'DOWN' | 'DEGRADED' | 'UNKNOWN';
  latencyMs: number | null;
  httpStatus: number | null;
  changedAt: string;
}

export interface MetricUpdatedPayload {
  monitorId: string;
  checkedAt: string;
  checkStatus: 'UP' | 'DOWN' | 'DEGRADED';
  latencyMs: number | null;
  httpStatus: number | null;
  errorType: string | null;
}

export interface AlertCreatedPayload {
  alertId: string;
  monitorId: string;
  monitorName: string;
  ruleType: string;
  severity: string;
  title: string;
  firstTriggeredAt: string;
  incidentId: string | null;
}

export interface AlertUpdatedPayload {
  alertId: string;
  monitorId: string;
  status: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  resolutionType: string | null;
}

export interface IncidentCreatedPayload {
  incidentId: string;
  monitorId: string;
  monitorName: string;
  severity: string;
  cause: string;
  title: string;
  startedAt: string;
}

export interface IncidentUpdatedPayload {
  incidentId: string;
  monitorId: string;
  status: string;
  acknowledgedAt: string | null;
}

export interface IncidentResolvedPayload {
  incidentId: string;
  monitorId: string;
  monitorName: string;
  resolvedAt: string;
  resolutionType: string;
  durationSeconds: number;
}

export interface NotificationCreatedPayload {
  notificationId: string;
  type: string;
  severity: string | null;
  title: string;
  message: string;
  monitorId: string | null;
  alertId: string | null;
  incidentId: string | null;
  createdAt: string;
}
