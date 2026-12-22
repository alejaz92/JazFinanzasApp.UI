import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Fund, FundCash } from '../models/fund.model';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment.development';
import { FundAddRequest } from '../models/fund-add-request.model';
import { FundWithdrawal } from '../models/fund-withdrawal.model';
import { FundSummary } from '../models/fund-summary.model';
import { FundStatsDTO, FundDetailStatsDTO, FundValueByDateDTO } from '../models/fund-stats.model';

@Injectable({
  providedIn: 'root'
})
export class FundService {

  constructor(private http: HttpClient) { }

  getAllFunds(): Observable<Fund[]> {
      return this.http.get<Fund[]>(`${environment.apiBaseURL}/api/Fund`);
  
    }
    deleteFund(id: number): Observable<Fund[]> {
      return this.http.delete<Fund[]>(`${environment.apiBaseURL}/api/Fund/${id}`);
    }
    addFund(model: FundAddRequest): Observable<void> {
      return this.http.post<void>(`${environment.apiBaseURL}/api/Fund`, model);
    }  
    getFundById(id: number): Observable<Fund> {
      return this.http.get<Fund>(`${environment.apiBaseURL}/api/Fund/${id}`);
    }
    updateFund(id: number, Fund: FundAddRequest): Observable<Fund> {
      return this.http.put<Fund>(`${environment.apiBaseURL}/api/Fund/${id}`, Fund);
    }

    // get default fund
    getDefaultFund(): Observable<Fund> {
      return this.http.get<Fund>(`${environment.apiBaseURL}/api/Fund/default`);
    }

    // cada fondo con lo que tiene, cómo está invertido y a qué ritmo junta
    getSummary(): Observable<FundSummary[]> {
      return this.http.get<FundSummary[]>(`${environment.apiBaseURL}/api/Fund/summary`);
    }

    // lo que se sacó de los fondos hacia el día a día (plan-carteras-como-fondos-v2, D4); por defecto, este año
    getWithdrawals(fundId?: number): Observable<FundWithdrawal[]> {
      const query = fundId ? `?fundId=${fundId}` : '';
      return this.http.get<FundWithdrawal[]>(`${environment.apiBaseURL}/api/Fund/withdrawals${query}`);
    }

    // efectivo apartado y disponible de cada fondo
    getFundCash(): Observable<FundCash[]> {
      return this.http.get<FundCash[]>(`${environment.apiBaseURL}/api/Fund/cash`);
    }

    // valor actual/original de cada fondo del usuario (docs/plans/activos/portfolios-estadisticas.md)
    getFundStats(): Observable<FundStatsDTO[]> {
      return this.http.get<FundStatsDTO[]>(`${environment.apiBaseURL}/api/report/FundStats`);
    }

    // composición y holdings (desagregados por cuenta) de un fondo puntual
    getFundDetailStats(fundId: number): Observable<FundDetailStatsDTO> {
      return this.http.get<FundDetailStatsDTO>(`${environment.apiBaseURL}/api/report/FundStats/${fundId}`);
    }

    // evolución mensual del valor de un fondo (últimos 12 meses)
    getFundValueHistory(fundId: number): Observable<FundValueByDateDTO[]> {
      return this.http.get<FundValueByDateDTO[]>(`${environment.apiBaseURL}/api/report/FundStats/${fundId}/history`);
    }
}
