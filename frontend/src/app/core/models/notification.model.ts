import { Severity } from './alert.model';

export type NotificationType =
  | 'ALERT_CREATED'
  | 'INCIDENT_CREATED'
  | 'INCIDENT_RESOLVED'
  | 'MONITOR_RECOVERED';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  severity?: Severity;
  title: string;
  message?: string;
  monitorId?: string;
  alertId?: string;
  incidentId?: string;
  readAt?: string;
  createdAt: string;
}

export interface UnreadCountResponse {
  count: number;
}
