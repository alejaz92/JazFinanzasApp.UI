import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environments/environment.development';

import { Observable } from 'rxjs';
import { CurrencyExchange } from '../../CurrencyExchange/models/CurrencyExchange.model';
import { FundTransferAdd } from '../models/FundTransferAdd.model';



@Injectable({
  providedIn: 'root'
})
export class FundTransferService {

  constructor(private http: HttpClient) { }

  getFundTransfers(page: number, itemsPerPage: number) {
    return this.http.get<{transactionsDTO: CurrencyExchange[], totalCount: number}>(`${environment.apiBaseURL}/api/FundTransfer?page=${page}&pageSize=${itemsPerPage}`);
  }
  
  createCurrencyExchange(fundTransfer: FundTransferAdd): Observable<FundTransferAdd> {
    return this.http.post<FundTransferAdd>(`${environment.apiBaseURL}/api/FundTransfer`, fundTransfer);
  }

  deleteCurrencyExchange(id: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiBaseURL}/api/FundTransfer/${id}`);
  }

}
