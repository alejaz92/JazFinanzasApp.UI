import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment.development';
import { FundCoverage, FundCoverageSave, FundCoverageTarget } from '../models/fund-coverage.model';

@Injectable({
  providedIn: 'root'
})
export class FundCoverageService {
  private readonly url = `${environment.apiBaseURL}/api/FundCoverage`;

  constructor(private http: HttpClient) { }

  getFor(targetKind: FundCoverageTarget, targetId: number): Observable<FundCoverage | null> {
    return this.http.get<FundCoverage[]>(`${this.url}?targetKind=${targetKind}&targetId=${targetId}`)
      .pipe(map(list => list[0] ?? null));
  }

  getByFund(fundId: number): Observable<FundCoverage[]> {
    return this.http.get<FundCoverage[]>(`${this.url}?fundId=${fundId}`);
  }

  save(coverage: FundCoverageSave): Observable<FundCoverage> {
    return this.http.put<FundCoverage>(this.url, coverage);
  }

  remove(targetKind: FundCoverageTarget, targetId: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${targetKind}/${targetId}`);
  }
}
