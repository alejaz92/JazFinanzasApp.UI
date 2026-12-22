import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import type { EChartsOption } from 'echarts';
import { FundService } from '../services/fund.service';
import { FundSummary, SUMMARY_GROUP_LABELS } from '../models/fund-summary.model';
import { FundWithdrawal } from '../models/fund-withdrawal.model';
import { FundValueByDateDTO } from '../models/fund-stats.model';
import { AssetService } from '../../asset/services/asset.service';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ChartComponent } from '../../../shared/components/chart/chart.component';
import { ChartThemeService } from '../../../shared/services/chart-theme.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { CurrencyInvestmentFormatPipe } from '../../../shared/pipes/currencyInvestmentFormat/currency-investment-format.pipe';

// Un fondo (Flujo 6): cómo está invertido contra su referencia, su evolución y lo que sacó.
@Component({
    selector: 'app-funds-detail',
    templateUrl: './funds-detail.component.html',
    imports: [NgIf, NgFor, DatePipe, RouterLink, LoadingComponent, ChartComponent, BackButtonComponent, CurrencyFiatFormatPipe, CurrencyInvestmentFormatPipe]
})
export class FundsDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly fundService = inject(FundService);
  private readonly assetService = inject(AssetService);
  private readonly chartTheme = inject(ChartThemeService);

  readonly groupLabels = SUMMARY_GROUP_LABELS;

  isLoading = true;
  failed = false;
  fund: FundSummary | null = null;
  withdrawals: FundWithdrawal[] = [];
  evolutionOptions: EChartsOption | null = null;
  // La serie de evolución viene en la moneda de referencia principal, no necesariamente en dólares.
  referenceSymbol = '';

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    forkJoin({ funds: this.fundService.getSummary(), withdrawals: this.fundService.getWithdrawals(id) }).subscribe({
      next: ({ funds, withdrawals }) => {
        this.fund = funds.find(f => f.fundId === id) ?? null;
        this.withdrawals = withdrawals;
        this.isLoading = false;
      },
      error: () => {
        this.failed = true;
        this.isLoading = false;
      }
    });

    // La evolución llega por su cuenta: es lo más lento y el resto no la necesita.
    this.fundService.getFundValueHistory(id).subscribe({
      next: series => this.renderEvolution(series),
      error: () => this.evolutionOptions = null
    });
    this.assetService.getReferenceAssets().subscribe(assets => this.referenceSymbol = assets.find(a => a.isMainReference)?.symbol ?? '');
  }

  private renderEvolution(series: FundValueByDateDTO[]): void {
    if (!series.length) return;
    const labels = series.map(s => new Date(s.date).toLocaleDateString('es-AR', { month: 'short', year: 'numeric' }));
    const format = (v: number) => this.chartTheme.formatNumber(v, { maximumFractionDigits: 0 });
    this.evolutionOptions = this.chartTheme.lineOptions(labels, series.map(s => s.value), { colorIndex: 6, smooth: true, formatValue: format });
  }
}
