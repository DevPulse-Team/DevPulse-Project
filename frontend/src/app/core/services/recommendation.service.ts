import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Recommendation, UpdateRecommendationRequest } from '../models/recommendation.model';

@Injectable({
  providedIn: 'root'
})
export class RecommendationService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/recommendations`;

  getRecommendations(category?: string, cause?: string): Observable<Recommendation[]> {
    let params = new HttpParams();
    if (category) params = params.set('category', category);
    if (cause) params = params.set('cause', cause);

    return this.http.get<Recommendation[]>(this.apiUrl, { params });
  }

  updateRecommendation(id: string, request: UpdateRecommendationRequest): Observable<Recommendation> {
    return this.http.put<Recommendation>(`${this.apiUrl}/${id}`, request);
  }
}
