import { Component, OnInit, inject } from '@angular/core';
import { NgFor, NgIf, NgSwitch, NgSwitchCase, NgSwitchDefault } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FundService } from '../services/fund.service';
import { FundRecommendationsComponent } from '../fund-recommendations/fund-recommendations.component';
import { FundSummary, capProgress } from '../models/fund-summary.model';
import { PURPOSE_LABELS, capState } from '../utils/fund-profile.util';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';

// La pantalla "Fondos" (plan-carteras-como-fondos, Flujo 6): una tarjeta por fondo.
@Component({
    selector: 'app-funds-overview',
    templateUrl: './funds-overview.component.html',
    imports: [NgIf, NgFor, NgSwitch, NgSwitchCase, NgSwitchDefault, RouterLink, LoadingComponent, CurrencyFiatFormatPipe, FundRecommendationsComponent]
})
export class FundsOverviewComponent implements OnInit {
  private readonly fundService = inject(FundService);

  readonly purposeLabels = PURPOSE_LABELS;
  readonly capProgress = capProgress;
  readonly capState = capState;

  isLoading = true;
  failed = false;
  funds: FundSummary[] = [];
  totalUsd = 0;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.failed = false;
    this.fundService.getSummary().subscribe({
      next: funds => {
        this.funds = funds;
        this.totalUsd = funds.reduce((sum, f) => sum + f.totalUsd, 0);
        this.isLoading = false;
      },
      error: () => {
        this.failed = true;
        this.isLoading = false;
      }
    });
  }
}
