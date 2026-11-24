export type AlertRuleType = 'CONSECUTIVE_FAILURES' | 'HIGH_LATENCY_P95' | 'HIGH_ERROR_RATE';
export type Severity = 'WARNING' | 'CRITICAL';
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface Alert {
  id: string;
  monitorId: string;
  monitorName: string;
  ruleType: AlertRuleType;
  severity: Severity;
  status: AlertStatus;
  title: string;
  message?: string;
  metricValue?: number;
  thresholdValue?: number;
  occurrences: number;
  firstTriggeredAt: string;
  lastTriggeredAt: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  resolvedAt?: string;
  resolutionType?: 'AUTO' | 'MANUAL';
  incidentId?: string;
}

export interface AlertRule {
  id: string;
  monitorId: string;
  ruleType: AlertRuleType;
  thresholdValue?: number;
  windowMinutes?: number;
  minSamples?: number;
  severity: Severity;
  cooldownSeconds: number;
  enabled: boolean;
}

export interface UpdateAlertRuleRequest {
  thresholdValue?: number;
  windowMinutes?: number;
  minSamples?: number;
  severity: Severity;
  cooldownSeconds: number;
  enabled: boolean;
}
