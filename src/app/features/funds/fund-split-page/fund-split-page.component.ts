import { Component, OnDestroy, OnInit } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, forkJoin } from 'rxjs';
import { FundSplitService } from '../services/fund-split.service';
import { FundSplit, FundSplitHistory, FundSplitMode, SplitAccount } from '../models/fund-split.model';
import { claudeUnavailableText } from '../utils/claude-unavailable.util';
import {
  EditSection, LineRow, SOURCE_LABELS, SPLIT_POLL_MS, confirmProblem, corrections, editSections, linesTotal, reapply, recalculate, rowUsd
} from './fund-split-page.util';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';

// Repartir entre fondos (plan-carteras-como-fondos-v4, Flujos 1, 2 y 4): la cuenta de lo que hay, la propuesta y lo ya repartido.
@Component({
  selector: 'app-fund-split-page',
  templateUrl: './fund-split-page.component.html',
  imports: [NgIf, NgFor, DatePipe, FormsModule, RouterLink, LoadingComponent, BackButtonComponent, CurrencyFiatFormatPipe]
})
export class FundSplitPageComponent implements OnInit, OnDestroy {
  isLoading = true;
  loadFailed = false;
  isSaving = false;
  // El reparto abierto; sin ninguno se muestra la cuenta.
  split: FundSplit | null = null;
  account: SplitAccount | null = null;
  history: FundSplitHistory | null = null;

  sections: EditSection[] = [];
  keepNextMonth = false;
  total = 0;

  // El día de cobro, mientras se cambia; null para que lo calcule la app.
  editingPayDay = false;
  payDay: number | null = null;

  lines: LineRow[] = [];
  linesTotal = 0;
  problem: string | null = null;

  private poll?: ReturnType<typeof setTimeout>;

  constructor(private splitService: FundSplitService, private toastService: ToastService) { }

  ngOnInit(): void {
    forkJoin({
      account: this.splitService.getAccount(),
      split: this.splitService.getOpen(),
    }).subscribe({
      next: ({ account, split }) => {
        this.showAccount(account);
        this.show(split);
        this.isLoading = false;
      },
      error: error => {
        this.loadFailed = true;
        this.isLoading = false;
        this.toastService.error(error?.error?.message || 'No se pudo cargar el reparto');
      }
    });
    this.loadHistory();
  }

  ngOnDestroy(): void {
    clearTimeout(this.poll);
  }

  get claudeUnavailableText(): string | null {
    return claudeUnavailableText(this.split ? this.split.claudeUnavailable : this.account?.claudeUnavailable);
  }

  get sourceLabel(): string | null {
    return this.split?.source ? SOURCE_LABELS[this.split.source] : null;
  }

  usdOf(edit: EditSection['rows'][number]): number {
    return rowUsd(edit, this.account!.pesosPerUsd);
  }

  refresh(): void {
    this.total = recalculate(this.sections, this.account!, this.keepNextMonth);
  }

  refreshLines(): void {
    this.linesTotal = linesTotal(this.lines);
    this.problem = this.split ? confirmProblem(this.lines, this.split.freeCashUsd) : null;
  }

  editPayDay(): void {
    this.splitService.getSettings().subscribe({
      next: settings => {
        this.payDay = settings.salaryDay;
        this.editingPayDay = true;
      },
      error: error => this.toastService.error(error?.error?.message || 'No se pudo cargar el día de cobro')
    });
  }

  savePayDay(): void {
    const salaryDay = this.payDay || null;
    if (salaryDay != null && !(Number.isInteger(salaryDay) && salaryDay >= 1 && salaryDay <= 28)) {
      this.toastService.error('El día de cobro va del 1 al 28.');
      return;
    }
    this.save(this.splitService.updateSettings({ salaryDay }), 'Día de cobro guardado', () => {
      this.editingPayDay = false;
      this.reloadAccount();
    });
  }

  start(mode: FundSplitMode): void {
    if (this.total <= 0) return;
    this.save(this.splitService.start(mode, corrections(this.sections, this.keepNextMonth)), null, split => this.show(split));
  }

  retry(): void {
    this.save(this.splitService.retry(this.split!.id), null, split => this.show(split));
  }

  useRules(): void {
    this.save(this.splitService.useRules(this.split!.id), null, split => this.show(split));
  }

  confirm(): void {
    this.refreshLines();
    if (this.problem) return;
    const amounts = this.lines.map(l => ({ fundId: l.fundId, amountUsd: Number(l.amount) || 0 }));
    this.save(this.splitService.confirm(this.split!.id, amounts), 'Reparto confirmado', () => this.startOver());
  }

  discard(): void {
    this.save(this.splitService.discard(this.split!.id), 'Reparto descartado', () => this.startOver());
  }

  totalOf(split: FundSplit): number {
    return split.lines.reduce((sum, l) => sum + (l.confirmedUsd ?? 0), 0);
  }

  // Lo que recibió cada fondo, sin los que no recibieron nada.
  received(split: FundSplit) {
    return split.lines.filter(l => (l.confirmedUsd ?? 0) > 0);
  }

  // Confirmado o descartado: se vuelve a la cuenta, que ya no ve lo apartado.
  private startOver(): void {
    this.show(null);
    this.isLoading = true;
    this.splitService.getAccount().subscribe({
      next: account => {
        this.showAccount(account);
        this.isLoading = false;
      },
      error: error => {
        this.loadFailed = true;
        this.isLoading = false;
        this.toastService.error(error?.error?.message || 'No se pudo cargar la cuenta');
      }
    });
    this.loadHistory();
  }

  // Vuelve a pedir la cuenta sin perder lo que se había corregido.
  private reloadAccount(): void {
    this.splitService.getAccount().subscribe({
      next: account => {
        const previous = this.sections;
        const keep = this.keepNextMonth;
        this.showAccount(account);
        this.keepNextMonth = keep;
        reapply(this.sections, previous);
        this.refresh();
      },
      error: error => this.toastService.error(error?.error?.message || 'No se pudo actualizar la cuenta')
    });
  }

  private showAccount(account: SplitAccount): void {
    this.account = account;
    this.sections = editSections(account);
    this.keepNextMonth = account.nextMonth.keep;
    this.refresh();
  }

  private show(split: FundSplit | null): void {
    // Una consulta que no trae nada nuevo no pisa lo que se escribió.
    const same = split && this.split && split.id === this.split.id && split.status === this.split.status;
    this.split = split;
    if (!same) {
      this.lines = split?.status === 'SUGGESTED'
        ? split.lines.map(l => ({ fundId: l.fundId, name: l.fundName, suggested: l.suggestedUsd, amount: l.suggestedUsd, reason: l.reason }))
        : [];
    }
    this.refreshLines();
    this.schedulePoll();
  }

  private schedulePoll(): void {
    clearTimeout(this.poll);
    if (this.split?.status !== 'PREPARING' || !this.split.generating) return;
    this.poll = setTimeout(() => this.splitService.getOpen().subscribe({
      next: split => split ? this.show(split) : this.startOver(),
      error: () => this.schedulePoll()
    }), SPLIT_POLL_MS);
  }

  private loadHistory(): void {
    this.splitService.getHistory().subscribe({
      next: history => this.history = history,
      error: () => this.toastService.error('No se pudo cargar lo ya repartido')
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
