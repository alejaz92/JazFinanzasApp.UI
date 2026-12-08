import { Component, OnInit, ViewChild } from '@angular/core';
import { FundService } from '../services/fund.service';
import { FundStatsDTO } from '../models/fund-stats.model';
import { AssetService } from '../../asset/services/asset.service';
import { Asset } from '../../asset/models/asset.model';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { NgIf, NgFor } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';

@Component({
    selector: 'app-fund-list',
    templateUrl: './fund-list.component.html',
    styleUrls: ['./fund-list.component.css'],
    imports: [LoadingComponent, NgIf, RouterLink, NgFor, CurrencyFiatFormatPipe, ConfirmModalComponent]
})
export class FundListComponent implements OnInit {
  isLoading: boolean = true;
  funds: FundStatsDTO[] | null = null;
  mainReference: Asset | null = null;

  @ViewChild('deleteModal') deleteModal!: ConfirmModalComponent;
  private fundIdToDelete: number | null = null;

  constructor(
    private FundService: FundService,
    private assetService: AssetService,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    this.FundService.getFundStats().subscribe((response) => {
      this.funds = response;
      this.isLoading = false;
    });

    // moneda de referencia del usuario, para aclarar en qué está expresado "Valor actual"
    // (mismo patrón que reports.component.ts/home.component.ts)
    this.assetService.getReferenceAssets().subscribe((data: Asset[]) => {
      this.mainReference = data.find((x) => x.isMainReference) ?? null;
    });
  }

  onDelete(fundId: number): void {
    if (!fundId) return;
    this.fundIdToDelete = fundId;
    this.deleteModal.open();
  }

  onDeleteConfirmed(): void {
    if (!this.fundIdToDelete) return;

    this.FundService.deleteFund(this.fundIdToDelete)
      .subscribe({
        next: (response) => {
          this.toastService.success('Fondo eliminado correctamente');
          this.ngOnInit();
        },
        error: (error) => {
          if (error.error == 'Fund is used in transactions') {
            this.toastService.error('No se puede eliminar el fondo porque está siendo utilizado en transacciones');
          }
        }
      });

    this.fundIdToDelete = null;
  }

}
