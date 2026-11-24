import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Incident, IncidentDetail } from '../models/incident.model';
import { PageResponse } from '../models/monitor.model';

@Injectable({
  providedIn: 'root'
})
export class IncidentService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/incidents`;

  listIncidents(params?: {
    status?: string[];
    severity?: string;
    monitorId?: string;
    cause?: string;
    from?: string;
    to?: string;
    scope?: string;
    page?: number;
    size?: number;
  }): Observable<PageResponse<Incident>> {
    let httpParams = new HttpParams();

    if (params) {
      if (params.status && params.status.length > 0) {
        params.status.forEach(s => {
          httpParams = httpParams.append('status', s);
        });
      }
      if (params.severity) httpParams = httpParams.set('severity', params.severity);
      if (params.monitorId) httpParams = httpParams.set('monitorId', params.monitorId);
      if (params.cause) httpParams = httpParams.set('cause', params.cause);
      if (params.from) httpParams = httpParams.set('from', params.from);
      if (params.to) httpParams = httpParams.set('to', params.to);
      if (params.scope) httpParams = httpParams.set('scope', params.scope);
      if (params.page !== undefined) httpParams = httpParams.set('page', params.page.toString());
      if (params.size !== undefined) httpParams = httpParams.set('size', params.size.toString());
    }

    return this.http.get<PageResponse<Incident>>(this.apiUrl, { params: httpParams });
  }

  getIncident(id: string): Observable<IncidentDetail> {
    return this.http.get<IncidentDetail>(`${this.apiUrl}/${id}`);
  }

  acknowledgeIncident(id: string): Observable<IncidentDetail> {
    return this.http.post<IncidentDetail>(`${this.apiUrl}/${id}/acknowledge`, {});
  }

  resolveIncident(id: string): Observable<IncidentDetail> {
    return this.http.post<IncidentDetail>(`${this.apiUrl}/${id}/resolve`, {});
  }

  getSimilarIncidents(id: string, limit = 5): Observable<Incident[]> {
    return this.http.get<Incident[]>(`${this.apiUrl}/${id}/similar`, {
      params: new HttpParams().set('limit', limit.toString())
    });
  }
}
