export interface GeneralSettings {
  theme: 'LIGHT' | 'DARK';
  timezone: string;
}

export interface MonitoringSettings {
  defaultIntervalSeconds: number;
  requestTimeoutMs: number;
  failureThreshold: number;
  latencyThresholdMs: number;
  automaticMonitoringEnabled: boolean;
}

export interface RecommendationSettings {
  enabled: boolean;
  categories: string[];
}

export interface NotificationSettings {
  email: boolean;
  inApp: boolean;
}

export interface UserSettings {
  general: GeneralSettings;
  monitoring: MonitoringSettings;
  recommendations: RecommendationSettings;
  notifications: NotificationSettings;
}

export interface SystemSettings {
  minCheckIntervalSeconds: number;
  retentionCheckResultsDays: number;
  retentionAggregatesDays: number;
  retentionClosedIncidentsDays: number;
  retentionNotificationsDays: number;
}
