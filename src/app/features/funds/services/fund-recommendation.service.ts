import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment.development';
import { FundRecommendations } from '../models/fund-recommendation.model';

@Injectable({
  providedIn: 'root'
})
export class FundRecommendationService {
  private readonly url = `${environment.apiBaseURL}/api/FundRecommendation`;

  constructor(private http: HttpClient) { }

  get(): Observable<FundRecommendations> {
    return this.http.get<FundRecommendations>(this.url);
  }

  // La API contesta enseguida y la arma en segundo plano: hay que volver a preguntar.
  request(fundId: number): Observable<{ id: number }> {
    return this.http.post<{ id: number }>(`${this.url}/${fundId}`, {});
  }

  setFeedback(id: number, rating: number | null, comment: string | null): Observable<void> {
    return this.http.put<void>(`${this.url}/${id}/feedback`, { rating, comment });
  }

  setFollowed(id: number, optionId: number, followed: boolean): Observable<void> {
    return this.http.put<void>(`${this.url}/${id}/options/${optionId}/followed`, { followed });
  }
}
