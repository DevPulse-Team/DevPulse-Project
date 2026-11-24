import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CheckFilterParams, CheckResult } from '../models/check.model';
import { PageResponse } from '../models/monitor.model';

@Injectable({
  providedIn: 'root'
})
export class CheckService {
  private http = inject(HttpClient);

  getChecks(monitorId: string, options?: CheckFilterParams): Observable<PageResponse<CheckResult>> {
    let params = new HttpParams();
    if (options?.from) {
      params = params.set('from', options.from);
    }
    if (options?.to) {
      params = params.set('to', options.to);
    }
    if (options?.status) {
      params = params.set('status', options.status);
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

    return this.http.get<PageResponse<CheckResult>>(`/api/v1/monitors/${monitorId}/checks`, { params });
  }
}
