import { Component, OnInit, ViewChild } from '@angular/core';
import { FundTransferService } from '../services/fund-transfer.service';
import { CurrencyExchange } from '../../CurrencyExchange/models/CurrencyExchange.model';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { NgIf, NgFor, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgxPaginationModule } from 'ngx-pagination';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { CurrencyInvestmentFormatPipe } from '../../../shared/pipes/currencyInvestmentFormat/currency-investment-format.pipe';

@Component({
    selector: 'app-fund-transfer-list',
    templateUrl: './fund-transfer-list.component.html',
    styleUrls: ['./fund-transfer-list.component.css'],
    imports: [LoadingComponent, NgIf, RouterLink, NgFor, NgxPaginationModule, DatePipe, ConfirmModalComponent, CurrencyInvestmentFormatPipe]
})
export class FundTransferListComponent implements OnInit {
  isLoading: boolean = true;
  fundTransfers: any[] = [];
  page: number = 1;
  totalFundTransfers: number = 0;

  @ViewChild('deleteModal') deleteModal!: ConfirmModalComponent;
  private exchangeToDelete: CurrencyExchange | null = null;

  constructor(private fundTransferService: FundTransferService, private toastService: ToastService) { }

  ngOnInit(): void {
    this.loadFundTransfers();
  }

  loadFundTransfers() {
    this.fundTransferService.getFundTransfers(this.page, 20)
      .subscribe(response => {
        this.fundTransfers = response.transactionsDTO;
        this.totalFundTransfers = response.totalCount;

        this.isLoading = false;
      });
  }

  onPageChange(page: number) {
    this.page = page;
    this.loadFundTransfers();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  onDeleteExchange(fundTransfer: CurrencyExchange) {
    this.exchangeToDelete = fundTransfer;
    this.deleteModal.open();
  }

  onDeleteConfirmed(): void {
    if (!this.exchangeToDelete) return;

    this.fundTransferService.deleteCurrencyExchange(this.exchangeToDelete.id)
      .subscribe({
        next: () => {
          this.toastService.success('Movimiento eliminado correctamente');
          this.loadFundTransfers();
        },
        error: () => {
          this.toastService.error('Error al eliminar el movimiento');
        }
      });

    this.exchangeToDelete = null;
  }

}
