import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CreateMonitorRequest,
  Monitor,
  MonitorStatus,
  MonitorSummary,
  PageResponse,
  UpdateMonitorRequest
} from '../models/monitor.model';

@Injectable({
  providedIn: 'root'
})
export class MonitorService {
  private http = inject(HttpClient);

  getMonitors(options?: {
    status?: MonitorStatus;
    search?: string;
    scope?: string;
    page?: number;
    size?: number;
    sort?: string;
  }): Observable<PageResponse<MonitorSummary>> {
    let params = new HttpParams();
    if (options?.status) {
      params = params.set('status', options.status);
    }
    if (options?.search) {
      params = params.set('search', options.search);
    }
    if (options?.scope) {
      params = params.set('scope', options.scope);
    }
    if (options?.page !== undefined) {
      params = params.set('page', options.page.toString());
    }
    if (options?.size !== undefined) {
      params = params.set('size', options.size.toString());
    }
    if (options?.sort) {
      params = params.set('sort', options.sort);
    }

    return this.http.get<PageResponse<MonitorSummary>>('/api/v1/monitors', { params });
  }

  getMonitor(id: string): Observable<Monitor> {
    return this.http.get<Monitor>(`/api/v1/monitors/${id}`);
  }

  createMonitor(request: CreateMonitorRequest): Observable<Monitor> {
    return this.http.post<Monitor>('/api/v1/monitors', request);
  }

  updateMonitor(id: string, request: UpdateMonitorRequest): Observable<Monitor> {
    return this.http.put<Monitor>(`/api/v1/monitors/${id}`, request);
  }

  deleteMonitor(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/monitors/${id}`);
  }

  pauseMonitor(id: string): Observable<Monitor> {
    return this.http.post<Monitor>(`/api/v1/monitors/${id}/pause`, {});
  }

  resumeMonitor(id: string): Observable<Monitor> {
    return this.http.post<Monitor>(`/api/v1/monitors/${id}/resume`, {});
  }
}
