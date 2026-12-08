import { Component, OnInit, ViewChild } from '@angular/core';
import { NgIf, NgFor, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgxPaginationModule } from 'ngx-pagination';
import { FundTransferService } from '../services/fund-transfer.service';
import { FundTransfer } from '../models/fund-transfer.model';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { CurrencyInvestmentFormatPipe } from '../../../shared/pipes/currencyInvestmentFormat/currency-investment-format.pipe';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';

@Component({
    selector: 'app-fund-transfer-list',
    templateUrl: './fund-transfer-list.component.html',
    styleUrls: ['./fund-transfer-list.component.css'],
    imports: [LoadingComponent, NgIf, RouterLink, NgFor, NgxPaginationModule, DatePipe, ConfirmModalComponent,
        CurrencyInvestmentFormatPipe, CurrencyFiatFormatPipe]
})
export class FundTransferListComponent implements OnInit {
  isLoading = true;
  transfers: FundTransfer[] = [];
  page = 1;
  totalCount = 0;

  @ViewChild('deleteModal') deleteModal!: ConfirmModalComponent;
  private idToDelete: number | null = null;

  constructor(private fundTransferService: FundTransferService, private toastService: ToastService) { }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.fundTransferService.getFundTransfers(this.page, 20).subscribe({
      next: (response) => {
        this.transfers = response.transfers;
        this.totalCount = response.totalCount;
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.toastService.error('No se pudieron cargar los movimientos');
      }
    });
  }

  onPageChange(page: number): void {
    this.page = page;
    this.load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  onDelete(id: number): void {
    this.idToDelete = id;
    this.deleteModal.open();
  }

  onDeleteConfirmed(): void {
    if (!this.idToDelete) return;

    this.fundTransferService.deleteFundTransfer(this.idToDelete).subscribe({
      next: () => {
        this.toastService.success('Movimiento eliminado correctamente');
        this.load();
      },
      error: (error) => this.toastService.error(error?.error?.message || 'No se pudo eliminar el movimiento')
    });

    this.idToDelete = null;
  }
}
