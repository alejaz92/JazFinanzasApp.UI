import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment.development';
import { FundAllocationAmount } from '../models/fund-allocation.model';
import { FundSplit, FundSplitHistory, FundSplitMode, SplitAccount, SplitCorrections } from '../models/fund-split.model';

@Injectable({
  providedIn: 'root'
})
export class FundSplitService {
  private readonly url = `${environment.apiBaseURL}/api/FundSplit`;

  constructor(private http: HttpClient) { }

  // La cuenta de hoy: solo lectura, no crea nada ni le pide nada a Claude.
  getAccount(): Observable<SplitAccount> {
    return this.http.get<SplitAccount>(`${this.url}/account`);
  }

  // null si no hay ninguno abierto.
  getOpen(): Observable<FundSplit | null> {
    return this.http.get<FundSplit | null>(`${this.url}/open`);
  }

  start(mode: FundSplitMode, corrections: SplitCorrections): Observable<FundSplit> {
    return this.http.post<FundSplit>(this.url, { mode, corrections });
  }

  retry(id: number): Observable<FundSplit> {
    return this.http.post<FundSplit>(`${this.url}/${id}/retry`, {});
  }

  useRules(id: number): Observable<FundSplit> {
    return this.http.post<FundSplit>(`${this.url}/${id}/rules`, {});
  }

  confirm(id: number, lines: FundAllocationAmount[]): Observable<FundSplit> {
    return this.http.post<FundSplit>(`${this.url}/${id}/confirm`, { lines });
  }

  discard(id: number): Observable<void> {
    return this.http.post<void>(`${this.url}/${id}/discard`, {});
  }

  getHistory(): Observable<FundSplitHistory> {
    return this.http.get<FundSplitHistory>(`${this.url}/history`);
  }
}
