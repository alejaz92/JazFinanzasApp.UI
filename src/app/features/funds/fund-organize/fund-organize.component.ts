import { Component, OnInit, ViewChild } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { FundService } from '../services/fund.service';
import { Fund } from '../models/fund.model';
import { activeFunds, sortFunds } from '../utils/fund-profile.util';
import { FundTransferService } from '../../fundTransfer/services/fund-transfer.service';
import { FundHolding, FundReorganizationPreview, FundTransferAdd, FundTransferCashLine, FundTransferInvestmentLine } from '../../fundTransfer/models/fund-transfer.model';
import { incompleteLines } from '../../fundTransfer/utils/fund-transfer.util';
import { FundLinesEditorComponent } from '../../fundTransfer/fund-lines-editor/fund-lines-editor.component';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { CurrencyInvestmentFormatPipe } from '../../../shared/pipes/currencyInvestmentFormat/currency-investment-format.pipe';
import { PreviewFundRow, balancesUnchanged, previewRows } from './fund-preview.util';

// "Ordenar mis fondos" (plan-carteras-como-fondos, D6): propuesta editable, vista previa y confirmación.
@Component({
    selector: 'app-fund-organize',
    templateUrl: './fund-organize.component.html',
    imports: [NgIf, NgFor, RouterLink, LoadingComponent, BackButtonComponent, SubmitButtonComponent, ConfirmModalComponent,
        FundLinesEditorComponent, CurrencyFiatFormatPipe, CurrencyInvestmentFormatPipe]
})
export class FundOrganizeComponent implements OnInit {
  isLoading = true;
  isPreviewing = false;
  isApplying = false;
  loadFailed = false;
  funds: Fund[] = [];
  holdings: FundHolding[] = [];
  investments: FundTransferInvestmentLine[] = [];
  cash: FundTransferCashLine[] = [];
  notes: string[] = [];
  freeDollarsUsd = 0;
  preview: PreviewFundRow[] = [];
  balances: FundReorganizationPreview['balances'] = [];
  balancesUnchanged = true;
  // Al tocar una línea, la vista previa deja de corresponder: no se confirma sin verla de nuevo.
  previewStale = false;
  // Cuántas veces se tocaron las líneas: una vista previa que llega tarde sigue vieja.
  private edits = 0;

  @ViewChild('applyModal') applyModal!: ConfirmModalComponent;

  constructor(
    private fundService: FundService,
    private fundTransferService: FundTransferService,
    private router: Router,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    this.load();
  }

  // Carga (o vuelve a cargar) la propuesta del backend, descartando lo editado.
  load(): void {
    this.isLoading = true;
    forkJoin({ funds: this.fundService.getAllFunds(), reorganization: this.fundTransferService.getReorganization() }).subscribe({
      next: ({ funds, reorganization }) => {
        this.funds = sortFunds(activeFunds(funds));
        this.holdings = reorganization.holdings;
        this.investments = reorganization.proposal.investments;
        this.cash = reorganization.proposal.cash;
        this.notes = reorganization.notes;
        this.freeDollarsUsd = reorganization.freeDollarsUsd;
        this.show(reorganization.preview);
        this.loadFailed = false;
        this.isLoading = false;
      },
      error: (error) => {
        this.loadFailed = true;
        this.isLoading = false;
        this.toastService.error(error?.error?.message || 'No se pudo armar la propuesta');
      }
    });
  }

  get hasLines(): boolean {
    return this.investments.length + this.cash.length > 0;
  }

  onLinesChanged(): void {
    this.edits++;
    this.previewStale = true;
  }

  onPreview(): void {
    if (this.isPreviewing || !this.checkLines()) return;
    this.isPreviewing = true;
    const asked = this.edits;
    this.fundTransferService.previewReorganization(this.toTransfer()).subscribe({
      next: (preview) => {
        this.isPreviewing = false;
        this.show(preview);
        this.previewStale = asked !== this.edits;
      },
      error: (error) => {
        this.isPreviewing = false;
        this.toastService.error(error?.error?.message || 'No se pudo calcular cómo queda');
      }
    });
  }

  onConfirm(): void {
    if (this.previewStale || !this.hasLines) return;
    if (this.checkLines()) this.applyModal.open();
  }

  apply(): void {
    if (this.isApplying) return;
    this.isApplying = true;
    this.fundTransferService.applyReorganization(this.toTransfer()).subscribe({
      next: () => {
        this.isApplying = false;
        this.toastService.success('Tus fondos quedaron ordenados');
        this.router.navigate(['/management/fund']);
      },
      error: (error) => {
        this.isApplying = false;
        this.toastService.error(error?.error?.message || 'No se pudo ordenar');
      }
    });
  }

  private checkLines(): boolean {
    const problem = incompleteLines(this.investments, this.cash);
    if (problem) this.toastService.error(problem);
    return !problem;
  }

  // La fecha la pone el backend (hoy).
  private toTransfer(): FundTransferAdd {
    return { date: new Date().toISOString(), investments: this.investments, cash: this.cash };
  }

  private show(preview: FundReorganizationPreview): void {
    this.preview = previewRows(preview);
    this.balances = preview.balances;
    this.balancesUnchanged = balancesUnchanged(preview);
    this.previewStale = false;
  }
}
