import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Alert, AlertRule, UpdateAlertRuleRequest } from '../models/alert.model';
import { PageResponse } from '../models/monitor.model';

@Injectable({
  providedIn: 'root'
})
export class AlertService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiBaseUrl;

  listAlerts(params?: {
    status?: string[];
    severity?: string;
    monitorId?: string;
    from?: string;
    to?: string;
    scope?: string;
    page?: number;
    size?: number;
  }): Observable<PageResponse<Alert>> {
    let httpParams = new HttpParams();

    if (params) {
      if (params.status && params.status.length > 0) {
        params.status.forEach(s => {
          httpParams = httpParams.append('status', s);
        });
      }
      if (params.severity) httpParams = httpParams.set('severity', params.severity);
      if (params.monitorId) httpParams = httpParams.set('monitorId', params.monitorId);
      if (params.from) httpParams = httpParams.set('from', params.from);
      if (params.to) httpParams = httpParams.set('to', params.to);
      if (params.scope) httpParams = httpParams.set('scope', params.scope);
      if (params.page !== undefined) httpParams = httpParams.set('page', params.page.toString());
      if (params.size !== undefined) httpParams = httpParams.set('size', params.size.toString());
    }

    return this.http.get<PageResponse<Alert>>(`${this.apiUrl}/alerts`, { params: httpParams });
  }

  getAlert(id: string): Observable<Alert> {
    return this.http.get<Alert>(`${this.apiUrl}/alerts/${id}`);
  }

  acknowledgeAlert(id: string): Observable<Alert> {
    return this.http.post<Alert>(`${this.apiUrl}/alerts/${id}/acknowledge`, {});
  }

  resolveAlert(id: string): Observable<Alert> {
    return this.http.post<Alert>(`${this.apiUrl}/alerts/${id}/resolve`, {});
  }

  getAlertRules(monitorId: string): Observable<AlertRule[]> {
    return this.http.get<AlertRule[]>(`${this.apiUrl}/monitors/${monitorId}/alert-rules`);
  }

  updateAlertRule(monitorId: string, ruleId: string, request: UpdateAlertRuleRequest): Observable<AlertRule> {
    return this.http.put<AlertRule>(`${this.apiUrl}/monitors/${monitorId}/alert-rules/${ruleId}`, request);
  }
}
