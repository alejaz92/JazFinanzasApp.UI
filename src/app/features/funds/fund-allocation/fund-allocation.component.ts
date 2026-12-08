import { Component, OnInit } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, forkJoin } from 'rxjs';
import { FundService } from '../services/fund.service';
import { FundAllocationService } from '../services/fund-allocation.service';
import { Fund } from '../models/fund.model';
import { ExtraordinaryIncome, FundAllocation, FundAllocationAmount, FundAllocationHistory } from '../models/fund-allocation.model';
import { FundSplitComponent } from '../fund-split/fund-split.component';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';

const STATUS_LABELS = { SUGGESTED: 'Sin decidir', CONFIRMED: 'Confirmado', SKIPPED: 'Salteado' };

export function monthLabel(month: string): string {
    return new Date(month).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
}

// El reparto del mes y los ingresos extraordinarios (plan-carteras-como-fondos, D7 y D8), con su historia.
@Component({
    selector: 'app-fund-allocation',
    templateUrl: './fund-allocation.component.html',
    imports: [NgIf, NgFor, DatePipe, FormsModule, RouterLink, LoadingComponent, BackButtonComponent, FundSplitComponent, CurrencyFiatFormatPipe]
})
export class FundAllocationComponent implements OnInit {
  readonly monthLabel = monthLabel;
  readonly statusLabels = STATUS_LABELS;

  isLoading = true;
  loadFailed = false;
  isSaving = false;
  funds: Fund[] = [];
  current: FundAllocation | null = null;
  incomes: ExtraordinaryIncome[] = [];
  history: FundAllocationHistory | null = null;
  // El reparto abierto de un extraordinario.
  openIncomeId: number | null = null;
  openAllocation: FundAllocation | null = null;
  incomeOverride: number | null = null;

  constructor(
    private fundService: FundService,
    private allocationService: FundAllocationService,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    forkJoin({
      funds: this.fundService.getAllFunds(),
      current: this.allocationService.getCurrent(),
      incomes: this.allocationService.getExtraordinary(),
    }).subscribe({
      next: ({ funds, current, incomes }) => {
        this.funds = funds;
        this.show(current);
        this.incomes = incomes;
        this.isLoading = false;
        this.loadHistory();
      },
      error: (error) => {
        this.loadFailed = true;
        this.isLoading = false;
        this.toastService.error(error?.error?.message || 'No se pudo cargar el reparto');
      }
    });
  }

  recalculate(): void {
    // Un campo numérico vacío llega como null: vuelve al ingreso esperado.
    this.save(this.allocationService.recalculate(this.incomeOverride), 'Reparto recalculado', allocation => this.show(allocation));
  }

  confirm(lines: FundAllocationAmount[]): void {
    this.save(this.allocationService.confirm(lines), 'Reparto confirmado', allocation => {
      this.show(allocation);
      this.loadHistory();
    });
  }

  skip(): void {
    this.save(this.allocationService.skip(), 'Mes salteado', () => this.reloadCurrent());
  }

  openExtraordinary(income: ExtraordinaryIncome): void {
    this.save(this.allocationService.acceptExtraordinary(income.id), null, allocation => {
      income.status = 'CONFIRMED';
      this.openIncomeId = income.id;
      this.openAllocation = allocation;
    });
  }

  reject(income: ExtraordinaryIncome): void {
    this.save(this.allocationService.rejectExtraordinary(income.id), 'Queda como un ingreso común', () => this.close(income.id));
  }

  confirmExtraordinary(id: number, lines: FundAllocationAmount[]): void {
    this.save(this.allocationService.confirmExtraordinary(id, lines), 'Ingreso repartido', () => {
      this.close(id);
      // Lo apartado cambia el efectivo libre y lo que le falta a cada tope.
      this.reloadCurrent();
    });
  }

  skipExtraordinary(id: number): void {
    this.save(this.allocationService.skipExtraordinary(id), 'Queda todo en el día a día', () => {
      this.close(id);
      this.loadHistory();
    });
  }

  private show(allocation: FundAllocation | null): void {
    this.current = allocation;
    this.incomeOverride = allocation?.incomeOverrideUsd ?? null;
  }

  private close(incomeId: number): void {
    this.incomes = this.incomes.filter(i => i.id !== incomeId);
    this.openIncomeId = null;
    this.openAllocation = null;
  }

  private reloadCurrent(): void {
    this.allocationService.getCurrent().subscribe(allocation => this.show(allocation));
    this.loadHistory();
  }

  private loadHistory(): void {
    this.allocationService.getHistory().subscribe({
      next: history => this.history = history,
      error: () => this.toastService.error('No se pudo cargar la historia de los repartos')
    });
  }

  private save<T>(request: Observable<T>, message: string | null, done: (result: T) => void): void {
    if (this.isSaving) return;
    this.isSaving = true;
    request.subscribe({
      next: result => {
        this.isSaving = false;
        if (message) this.toastService.success(message);
        done(result);
      },
      error: error => {
        this.isSaving = false;
        this.toastService.error(error?.error?.message || 'No se pudo guardar');
      }
    });
  }
}
