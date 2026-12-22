import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment.development';
import { FundAllocationSettings } from '../models/fund-allocation-settings.model';
import { ExtraordinaryIncome, FundAllocation, FundAllocationAmount, FundAllocationHistory } from '../models/fund-allocation.model';

@Injectable({
  providedIn: 'root'
})
export class FundAllocationService {
  private readonly url = `${environment.apiBaseURL}/api/FundAllocation`;

  constructor(private http: HttpClient) { }

  // El primer pedido del mes calcula el reparto; null si no hay fondos entre los que repartir.
  getCurrent(): Observable<FundAllocation | null> {
    return this.http.get<FundAllocation | null>(`${this.url}/current`);
  }

  // La propuesta con la regla de cada fondo tal cual, para cuando Claude no puede o no se quiere esperar.
  proposeByRules(): Observable<FundAllocation> {
    return this.http.post<FundAllocation>(`${this.url}/current/rules`, {});
  }

  recalculate(incomeOverrideUsd: number | null): Observable<FundAllocation> {
    return this.http.post<FundAllocation>(`${this.url}/current/recalculate`, { incomeOverrideUsd });
  }

  confirm(lines: FundAllocationAmount[]): Observable<FundAllocation> {
    return this.http.post<FundAllocation>(`${this.url}/current/confirm`, { lines });
  }

  skip(): Observable<void> {
    return this.http.post<void>(`${this.url}/current/skip`, {});
  }

  getExtraordinary(): Observable<ExtraordinaryIncome[]> {
    return this.http.get<ExtraordinaryIncome[]>(`${this.url}/extraordinary`);
  }

  // Solo registra la respuesta: un extraordinario confirmado entra en la propuesta del mes, no abre un reparto aparte.
  decideExtraordinary(id: number, isExtraordinary: boolean): Observable<ExtraordinaryIncome> {
    return this.http.put<ExtraordinaryIncome>(`${this.url}/extraordinary/${id}/decision`, { isExtraordinary });
  }

  // Repetirlo sobre uno ya aceptado devuelve su reparto.
  acceptExtraordinary(id: number): Observable<FundAllocation> {
    return this.http.post<FundAllocation>(`${this.url}/extraordinary/${id}/accept`, {});
  }

  rejectExtraordinary(id: number): Observable<void> {
    return this.http.post<void>(`${this.url}/extraordinary/${id}/reject`, {});
  }

  confirmExtraordinary(id: number, lines: FundAllocationAmount[]): Observable<FundAllocation> {
    return this.http.post<FundAllocation>(`${this.url}/extraordinary/${id}/confirm`, { lines });
  }

  skipExtraordinary(id: number): Observable<void> {
    return this.http.post<void>(`${this.url}/extraordinary/${id}/skip`, {});
  }

  // Los ajustes del reparto; hasta el primer guardado rigen los valores por defecto.
  getSettings(): Observable<FundAllocationSettings> {
    return this.http.get<FundAllocationSettings>(`${this.url}/settings`);
  }

  updateSettings(settings: FundAllocationSettings): Observable<FundAllocationSettings> {
    return this.http.put<FundAllocationSettings>(`${this.url}/settings`, settings);
  }

  getHistory(): Observable<FundAllocationHistory> {
    return this.http.get<FundAllocationHistory>(`${this.url}/history`);
  }
}
