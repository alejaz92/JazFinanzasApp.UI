import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { DatePipe, NgFor, NgIf, NgSwitch, NgSwitchCase, NgSwitchDefault } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, of } from 'rxjs';
import { FundService } from '../services/fund.service';
import { FundAllocationService } from '../services/fund-allocation.service';
import { Fund } from '../models/fund.model';
import { ExtraordinaryIncome, FundAllocation, FundAllocationAmount, FundAllocationHistory } from '../models/fund-allocation.model';
import { FundAllocationSettings } from '../models/fund-allocation-settings.model';
import {
  GENERATION_MAX_MS, GENERATION_POLL_MS, PreparationState, SOURCE_LABELS, canProposeByRules, extraordinaryNote, preparationState, showsGapAlert, waitReasonText
} from '../utils/fund-allocation.util';
import { FundSplitComponent } from '../fund-split/fund-split.component';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';

const STATUS_LABELS = { PREPARING: 'En preparación', SUGGESTED: 'Sin decidir', CONFIRMED: 'Confirmado', SKIPPED: 'Salteado' };

export function monthLabel(month: string): string {
    return new Date(month).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
}

// El reparto del mes y los ingresos extraordinarios (plan-carteras-como-fondos, D7 y D8; plan-carteras-como-fondos-v2, D6 a D11), con su historia.
@Component({
    selector: 'app-fund-allocation',
    templateUrl: './fund-allocation.component.html',
    imports: [NgIf, NgFor, NgSwitch, NgSwitchCase, NgSwitchDefault, DatePipe, FormsModule, RouterLink, LoadingComponent, BackButtonComponent,
      FundSplitComponent, ConfirmModalComponent, CurrencyFiatFormatPipe]
})
export class FundAllocationComponent implements OnInit, OnDestroy {
  readonly monthLabel = monthLabel;
  readonly statusLabels = STATUS_LABELS;

  @ViewChild('recalculateModal') recalculateModal?: ConfirmModalComponent;

  isLoading = true;
  loadFailed = false;
  isSaving = false;
  funds: Fund[] = [];
  current: FundAllocation | null = null;
  incomes: ExtraordinaryIncome[] = [];
  history: FundAllocationHistory | null = null;
  settings: FundAllocationSettings | null = null;
  incomeOverride: number | null = null;
  // Claude tardó más de lo esperado: se deja de consultar y la madrugada sigue intentando.
  pollTimedOut = false;

  private poll?: ReturnType<typeof setTimeout>;
  private pollStartedAt = 0;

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
      // Sin los ajustes igual se puede repartir: solo falta saber si los extraordinarios van a mano.
      settings: this.allocationService.getSettings().pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ funds, current, incomes, settings }) => {
        this.funds = funds;
        this.settings = settings;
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

  ngOnDestroy(): void {
    clearTimeout(this.poll);
  }

  get preparation(): PreparationState | null {
    return this.current?.status === 'PREPARING' ? preparationState(this.current) : null;
  }

  get waitText(): string | null { return waitReasonText(this.current?.waitReason); }
  get canProposeByRules(): boolean { return !!this.current && canProposeByRules(this.current); }
  get showsGap(): boolean { return !!this.current && showsGapAlert(this.current); }

  // El rótulo de la propuesta; las de antes del plan (sin origen) se muestran como las de reglas.
  get sourceLabel(): string | null {
    if (!this.current || this.current.status === 'PREPARING') return null;
    if (this.current.kind === 'EXTRAORDINARY') return null;
    return SOURCE_LABELS[this.current.source === 'CLAUDE' ? 'CLAUDE' : 'RULES'];
  }

  // Con los extraordinarios "a mano", lo que entró y todavía no está repartido.
  get manualExtraordinaryUsd(): number {
    return this.settings?.extraordinarySplit === 'MANUAL' ? this.current?.extraordinaryUsd ?? 0 : 0;
  }

  noteOf(income: ExtraordinaryIncome): string | null {
    return extraordinaryNote(income, this.current, month => this.monthName(month));
  }

  private monthName(month: string): string {
    return new Date(month).toLocaleDateString('es-AR', { month: 'long' });
  }

  reload(): void {
    this.pollTimedOut = false;
    this.allocationService.getCurrent().subscribe(allocation => this.show(allocation));
  }

  // Volver a pedirle la propuesta a Claude cuesta: se confirma antes.
  askRecalculate(): void {
    this.recalculateModal?.open();
  }

  recalculate(): void {
    // Un campo numérico vacío llega como null: vuelve al ingreso esperado.
    this.save(this.allocationService.recalculate(this.incomeOverride), 'Se le volvió a pedir la propuesta a Claude', allocation => this.show(allocation));
  }

  proposeByRules(): void {
    this.save(this.allocationService.proposeByRules(), 'Propuesta por reglas lista', allocation => this.show(allocation));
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

  // "Sí, es extraordinario" entra en la propuesta del mes; "No, es común" vuelve a contar como un ingreso común.
  decide(income: ExtraordinaryIncome, isExtraordinary: boolean): void {
    this.save(this.allocationService.decideExtraordinary(income.id, isExtraordinary),
      isExtraordinary ? null : 'Queda como un ingreso común', decided => {
        if (!isExtraordinary) {
          this.incomes = this.incomes.filter(i => i.id !== income.id);
          return;
        }
        Object.assign(income, decided);
        income.status = 'CONFIRMED';
      });
  }

  private show(allocation: FundAllocation | null): void {
    this.current = allocation;
    this.incomeOverride = allocation?.incomeOverrideUsd ?? null;
    this.schedulePoll();
  }

  // Mientras Claude arma la propuesta se consulta cada 5 segundos, hasta 3 minutos.
  private schedulePoll(): void {
    clearTimeout(this.poll);
    if (this.current?.status !== 'PREPARING' || !this.current.generating) {
      this.pollStartedAt = 0;
      this.pollTimedOut = false;
      return;
    }
    this.pollStartedAt ||= Date.now();
    if (Date.now() - this.pollStartedAt >= GENERATION_MAX_MS) {
      this.pollTimedOut = true;
      return;
    }
    this.poll = setTimeout(() => this.allocationService.getCurrent().subscribe({
      next: allocation => this.show(allocation),
      error: () => this.schedulePoll()
    }), GENERATION_POLL_MS);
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
