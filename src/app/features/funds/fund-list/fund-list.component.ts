import { Component, OnInit, ViewChild } from '@angular/core';
import { NgIf, NgFor, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { FundService } from '../services/fund.service';
import { Fund } from '../models/fund.model';
import { FundAddRequest } from '../models/fund-add-request.model';
import { HORIZON_LABELS, PURPOSE_LABELS, activeFunds, capLabel, sortFunds } from '../utils/fund-profile.util';
import { AssetService } from '../../asset/services/asset.service';
import { Asset } from '../../asset/models/asset.model';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';

export interface FundRow {
  fund: Fund;
  value: number;
  purpose: string;
  horizon: string;
  cap: string;
}

@Component({
    selector: 'app-fund-list',
    templateUrl: './fund-list.component.html',
    styleUrls: ['./fund-list.component.css'],
    imports: [LoadingComponent, NgIf, NgFor, NgTemplateOutlet, RouterLink, CurrencyFiatFormatPipe, ConfirmModalComponent]
})
export class FundListComponent implements OnInit {
  isLoading = true;
  isSaving = false;
  rows: FundRow[] = [];
  archived: FundRow[] = [];
  mainReference: Asset | null = null;

  @ViewChild('deleteModal') deleteModal!: ConfirmModalComponent;
  private fundIdToDelete: number | null = null;

  constructor(
    private fundService: FundService,
    private assetService: AssetService,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    this.load();

    // moneda de referencia del usuario, para aclarar en qué está expresado "Valor actual"
    // (mismo patrón que reports.component.ts/home.component.ts)
    this.assetService.getReferenceAssets().subscribe((data: Asset[]) => {
      this.mainReference = data.find((x) => x.isMainReference) ?? null;
    });
  }

  load(): void {
    forkJoin({ funds: this.fundService.getAllFunds(), stats: this.fundService.getFundStats() }).subscribe({
      next: ({ funds, stats }) => {
        const values = new Map(stats.map(s => [s.fundId, s.actualValue]));
        const toRow = (fund: Fund): FundRow => ({
          fund,
          value: values.get(fund.id) ?? 0,
          purpose: PURPOSE_LABELS[fund.purpose],
          horizon: HORIZON_LABELS[fund.horizon],
          cap: fund.isDefault ? '' : capLabel(fund),
        });
        this.rows = sortFunds(activeFunds(funds)).map(toRow);
        this.archived = funds.filter(f => f.isArchived).map(toRow);
        this.isLoading = false;
        this.isSaving = false;
      },
      error: () => {
        this.isLoading = false;
        this.isSaving = false;
        this.toastService.error('No se pudieron cargar los fondos');
      }
    });
  }

  // La prioridad 1 es la primera; el fondo del día a día va arriba de todo y no tiene.
  move(row: FundRow, delta: -1 | 1): void {
    const priority = (row.fund.priority ?? 0) + delta;
    this.update(row, { priority }, 'Prioridad actualizada');
  }

  canMoveUp(row: FundRow): boolean {
    return !row.fund.isDefault && (row.fund.priority ?? 0) > 1;
  }

  canMoveDown(row: FundRow): boolean {
    return !row.fund.isDefault && (row.fund.priority ?? 0) < this.rows.filter(r => !r.fund.isDefault).length;
  }

  archive(row: FundRow): void {
    this.update(row, { isArchived: true }, 'Fondo archivado');
  }

  unarchive(row: FundRow): void {
    this.update(row, { isArchived: false }, 'Fondo recuperado');
  }

  onDelete(fundId: number): void {
    this.fundIdToDelete = fundId;
    this.deleteModal.open();
  }

  onDeleteConfirmed(): void {
    if (!this.fundIdToDelete) return;

    this.fundService.deleteFund(this.fundIdToDelete).subscribe({
      next: () => {
        this.toastService.success('Fondo eliminado correctamente');
        this.load();
      },
      error: (error) => this.toastService.error(error?.error?.message || 'No se pudo eliminar el fondo')
    });

    this.fundIdToDelete = null;
  }

  private update(row: FundRow, changes: Partial<FundAddRequest>, message: string): void {
    if (this.isSaving) return;
    this.isSaving = true;

    this.fundService.updateFund(row.fund.id, { name: row.fund.name, ...changes }).subscribe({
      next: () => {
        this.toastService.success(message);
        this.load();
      },
      error: (error) => {
        this.isSaving = false;
        this.toastService.error(error?.error?.message || 'No se pudo actualizar el fondo');
      }
    });
  }
}
