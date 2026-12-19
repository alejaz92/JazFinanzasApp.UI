import { Component, OnInit } from '@angular/core';
import { DecimalPipe, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { FundService } from '../services/fund.service';
import { FundAllocationService } from '../services/fund-allocation.service';
import { Fund } from '../models/fund.model';
import { ContributionSource, ExtraordinarySplit, FundAllocationSettings } from '../models/fund-allocation-settings.model';
import { activeFunds, sortFunds } from '../utils/fund-profile.util';
import {
  CONTRIBUTION_SOURCE_LABELS, EXTRAORDINARY_SPLIT_LABELS, extraordinaryLabel, fractionToPercent, percentToFraction, ruleLabel, usesDailyWeight
} from '../utils/fund-split-rule.util';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';

// Los ajustes del reparto (plan-carteras-como-fondos-v2, D3): de dónde sale la plata, cómo se divide un extraordinario y el mínimo.
// La regla de cada fondo se cambia en su ficha: acá solo se ve.
@Component({
  selector: 'app-fund-allocation-settings',
  templateUrl: './fund-allocation-settings.component.html',
  imports: [NgIf, NgFor, DecimalPipe, FormsModule, RouterLink, LoadingComponent, BackButtonComponent, SubmitButtonComponent]
})
export class FundAllocationSettingsComponent implements OnInit {
  readonly sources = Object.entries(CONTRIBUTION_SOURCE_LABELS).map(([value, label]) => ({ value: value as ContributionSource, label }));
  readonly splits = Object.entries(EXTRAORDINARY_SPLIT_LABELS).map(([value, label]) => ({ value: value as ExtraordinarySplit, label }));
  readonly ruleLabel = ruleLabel;
  readonly extraordinaryLabel = extraordinaryLabel;

  isLoading = true;
  loadFailed = false;
  isSubmitting = false;
  funds: Fund[] = [];

  contributionSource: ContributionSource = 'AT_INCOME';
  extraordinaryAdds = true;
  extraordinarySplit: ExtraordinarySplit = 'PRIORITY';
  commonAmountUsd: number | null = null;
  // El mínimo en porcentaje (10), no en fracción (0,10).
  floorPercent: number | null = 10;
  dailyFundWeight: number | null = null;

  constructor(
    private fundService: FundService,
    private allocationService: FundAllocationService,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    forkJoin({ settings: this.allocationService.getSettings(), funds: this.fundService.getAllFunds() }).subscribe({
      next: ({ settings, funds }) => {
        this.contributionSource = settings.contributionSource;
        this.extraordinaryAdds = settings.extraordinaryAdds;
        this.extraordinarySplit = settings.extraordinarySplit;
        this.commonAmountUsd = settings.commonAmountUsd;
        this.floorPercent = fractionToPercent(settings.floorPct);
        this.dailyFundWeight = settings.dailyFundWeight;
        this.funds = sortFunds(activeFunds(funds)).filter(f => !f.isDefault);
        this.isLoading = false;
      },
      error: () => {
        this.loadFailed = true;
        this.isLoading = false;
      }
    });
  }

  // Los extraordinarios se dividen solo si suman, y el peso del día a día solo cuenta "por prioridad".
  get showSplit(): boolean { return this.extraordinaryAdds || this.contributionSource === 'EXTRAORDINARY_ONLY'; }
  get showDailyWeight(): boolean { return this.showSplit && usesDailyWeight(this.extraordinarySplit); }
  get showExtraordinaryColumn(): boolean { return this.showSplit && this.extraordinarySplit === 'FUND_PCT'; }
  get hasCommonShare(): boolean { return this.funds.some(f => f.splitRuleKind === 'COMMON_SHARE'); }

  get extraordinaryTotalPercent(): number {
    return this.funds.reduce((sum, f) => sum + (fractionToPercent(f.extraordinaryPct) ?? 0), 0);
  }

  // El mensaje que impide guardar, o null.
  get error(): string | null {
    if (this.floorPercent == null || this.floorPercent < 0 || this.floorPercent > 100) return 'El mínimo tiene que estar entre 0 y 100 %.';
    if (this.commonAmountUsd != null && this.commonAmountUsd < 0) return 'El monto común no puede ser negativo.';
    if (this.showDailyWeight && this.dailyFundWeight != null && (this.dailyFundWeight < 1 || !Number.isInteger(this.dailyFundWeight)))
      return 'El peso del día a día tiene que ser un número entero, al menos 1.';
    return null;
  }

  save(): void {
    if (this.isSubmitting) return;
    const error = this.error;
    if (error) {
      this.toastService.error(error);
      return;
    }

    const request: FundAllocationSettings = {
      floorPct: percentToFraction(this.floorPercent) ?? 0,
      dailyFundWeight: this.showDailyWeight ? this.dailyFundWeight : null,
      contributionSource: this.contributionSource,
      extraordinaryAdds: this.extraordinaryAdds,
      extraordinarySplit: this.extraordinarySplit,
      commonAmountUsd: this.commonAmountUsd
    };

    this.isSubmitting = true;
    this.allocationService.updateSettings(request).subscribe({
      next: (saved) => {
        this.isSubmitting = false;
        this.dailyFundWeight = saved.dailyFundWeight;
        this.toastService.success('Ajustes del reparto guardados');
      },
      error: (error) => {
        this.isSubmitting = false;
        this.toastService.error(error?.error?.message || 'Error al guardar los ajustes del reparto');
      }
    });
  }
}
