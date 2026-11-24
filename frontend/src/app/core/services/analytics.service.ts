import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  AnalyticsSummary,
  AvailabilityPoint,
  ErrorRatePoint,
  LatencyPoint,
  SlowestMonitor
} from '../models/analytics.model';

@Injectable({
  providedIn: 'root'
})
export class AnalyticsService {
  private http = inject(HttpClient);

  getSummary(range: string = '24h', monitorId?: string): Observable<AnalyticsSummary> {
    let params = new HttpParams().set('range', range);
    if (monitorId) {
      params = params.set('monitorId', monitorId);
    }
    return this.http.get<AnalyticsSummary>('/api/v1/analytics/summary', { params });
  }

  getAvailability(range: string = '24h', monitorId?: string): Observable<AvailabilityPoint[]> {
    let params = new HttpParams().set('range', range);
    if (monitorId) {
      params = params.set('monitorId', monitorId);
    }
    return this.http.get<AvailabilityPoint[]>('/api/v1/analytics/availability', { params });
  }

  getLatency(range: string = '24h', monitorId?: string): Observable<LatencyPoint[]> {
    let params = new HttpParams().set('range', range);
    if (monitorId) {
      params = params.set('monitorId', monitorId);
    }
    return this.http.get<LatencyPoint[]>('/api/v1/analytics/latency', { params });
  }

  getErrorRate(range: string = '24h', monitorId?: string): Observable<ErrorRatePoint[]> {
    let params = new HttpParams().set('range', range);
    if (monitorId) {
      params = params.set('monitorId', monitorId);
    }
    return this.http.get<ErrorRatePoint[]>('/api/v1/analytics/error-rate', { params });
  }

  getSlowestMonitors(range: string = '24h', limit: number = 5): Observable<SlowestMonitor[]> {
    const params = new HttpParams().set('range', range).set('limit', limit.toString());
    return this.http.get<SlowestMonitor[]>('/api/v1/analytics/slowest-monitors', { params });
  }
}
