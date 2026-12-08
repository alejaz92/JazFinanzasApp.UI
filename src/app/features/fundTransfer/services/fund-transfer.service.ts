import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment.development';
import { FundReorganization, FundReorganizationPreview, FundTransfer, FundTransferAdd } from '../models/fund-transfer.model';

@Injectable({
  providedIn: 'root'
})
export class FundTransferService {
  private readonly url = `${environment.apiBaseURL}/api/FundTransfer`;

  constructor(private http: HttpClient) { }

  getFundTransfers(page: number, pageSize: number): Observable<{ transfers: FundTransfer[]; totalCount: number }> {
    return this.http.get<{ transfers: FundTransfer[]; totalCount: number }>(`${this.url}?page=${page}&pageSize=${pageSize}`);
  }

  createFundTransfer(transfer: FundTransferAdd): Observable<{ id: number }> {
    return this.http.post<{ id: number }>(this.url, transfer);
  }

  deleteFundTransfer(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  getReorganization(): Observable<FundReorganization> {
    return this.http.get<FundReorganization>(`${this.url}/reorganization`);
  }

  previewReorganization(transfer: FundTransferAdd): Observable<FundReorganizationPreview> {
    return this.http.post<FundReorganizationPreview>(`${this.url}/reorganization/preview`, transfer);
  }

  applyReorganization(transfer: FundTransferAdd): Observable<{ id: number }> {
    return this.http.post<{ id: number }>(`${this.url}/reorganization`, transfer);
  }
}
