import { Component, OnInit } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { FundTransferService } from '../services/fund-transfer.service';
import { FundService } from '../../funds/services/fund.service';
import { Fund, FundCash } from '../../funds/models/fund.model';
import { activeFunds, sortFunds } from '../../funds/utils/fund-profile.util';
import { FundHolding, FundTransferCashLine, FundTransferInvestmentLine } from '../models/fund-transfer.model';
import { incompleteLines, withdrawalPrefill } from '../utils/fund-transfer.util';
import { FundLinesEditorComponent } from '../fund-lines-editor/fund-lines-editor.component';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';

@Component({
    selector: 'app-fund-transfer-add',
    templateUrl: './fund-transfer-add.component.html',
    styleUrls: ['./fund-transfer-add.component.css'],
    imports: [NgIf, FormsModule, LoadingComponent, BackButtonComponent, SubmitButtonComponent, FundLinesEditorComponent]
})
export class FundTransferAddComponent implements OnInit {
  isLoading = true;
  isSubmitting = false;
  funds: Fund[] = [];
  holdings: FundHolding[] = [];
  fundCash: FundCash[] = [];
  date = today();
  note = '';
  investments: FundTransferInvestmentLine[] = [];
  cash: FundTransferCashLine[] = [];

  constructor(
    private fundTransferService: FundTransferService,
    private fundService: FundService,
    private router: Router,
    private route: ActivatedRoute,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    forkJoin({
      funds: this.fundService.getAllFunds(),
      reorganization: this.fundTransferService.getReorganization(),
      fundCash: this.fundService.getFundCash(),
    }).subscribe({
      next: ({ funds, reorganization, fundCash }) => {
        this.funds = sortFunds(activeFunds(funds));
        this.holdings = reorganization.holdings;
        this.fundCash = fundCash;
        // "Sacar": ?from=<fondo> o, desde el aviso de Inicio, ?to=daily (plan-carteras-como-fondos-v2, Flujo 1).
        const params = this.route.snapshot.queryParamMap;
        const from = params.get('from');
        if (from || params.get('to') === 'daily') {
          const line = withdrawalPrefill(this.funds.map(f => ({ id: f.id, isDefault: f.isDefault })), fundCash, from ? Number(from) : null);
          if (line) this.cash = [line];
        }
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.toastService.error('No se pudieron cargar los fondos');
      }
    });
  }

  onSubmit(): void {
    if (this.isSubmitting) return;

    const problem = !this.date ? 'Falta la fecha.'
      : this.investments.length + this.cash.length === 0 ? 'Agregá al menos una inversión o un monto.'
      : incompleteLines(this.investments, this.cash);
    if (problem) {
      this.toastService.error(problem);
      return;
    }

    this.isSubmitting = true;
    this.fundTransferService.createFundTransfer({
      date: this.date,
      note: this.note.trim() || null,
      investments: this.investments,
      cash: this.cash,
    }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.toastService.success('Movimiento guardado');
        this.router.navigate(['/fundTransfer']);
      },
      error: (error) => {
        this.isSubmitting = false;
        this.toastService.error(error?.error?.message || 'No se pudo guardar el movimiento');
      }
    });
  }
}

// La fecha de hoy en hora local, como la espera un input de fecha.
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
