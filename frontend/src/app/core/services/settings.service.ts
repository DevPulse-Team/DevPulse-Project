import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  GeneralSettings,
  MonitoringSettings,
  NotificationSettings,
  RecommendationSettings,
  SystemSettings,
  UserSettings
} from '../models/settings.model';

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  private http = inject(HttpClient);

  getUserSettings(): Observable<UserSettings> {
    return this.http.get<UserSettings>('/api/v1/settings/me');
  }

  updateGeneral(settings: GeneralSettings): Observable<GeneralSettings> {
    return this.http.put<GeneralSettings>('/api/v1/settings/me/general', settings);
  }

  updateMonitoring(settings: MonitoringSettings): Observable<MonitoringSettings> {
    return this.http.put<MonitoringSettings>('/api/v1/settings/me/monitoring', settings);
  }

  updateRecommendations(settings: RecommendationSettings): Observable<RecommendationSettings> {
    return this.http.put<RecommendationSettings>('/api/v1/settings/me/recommendations', settings);
  }

  updateNotifications(settings: NotificationSettings): Observable<NotificationSettings> {
    return this.http.put<NotificationSettings>('/api/v1/settings/me/notifications', settings);
  }

  getSystemSettings(): Observable<SystemSettings> {
    return this.http.get<SystemSettings>('/api/v1/settings/system');
  }

  updateSystemSettings(settings: SystemSettings): Observable<SystemSettings> {
    return this.http.put<SystemSettings>('/api/v1/settings/system', settings);
  }
}
