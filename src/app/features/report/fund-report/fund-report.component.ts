import { Component, effect, inject } from '@angular/core';
import { NgIf, NgFor, NgClass } from '@angular/common';
import type { EChartsOption } from 'echarts';

import { InvestmentReportService } from '../services/investment-report.service';
import { FundDetailReport, FundHoldingItem, InvestmentValuePoint } from '../models/investment-report.model';
import { ReportContextService } from '../../../shared/services/report-context.service';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ChartComponent } from '../../../shared/components/chart/chart.component';
import { ChartThemeService } from '../../../shared/services/chart-theme.service';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { CurrencyInvestmentFormatPipe } from '../../../shared/pipes/currencyInvestmentFormat/currency-investment-format.pipe';
import { CurrencyQuoteFormatPipe } from '../../../shared/pipes/currencyQuoteFormat/currency-quote-format.pipe';
import { InfoButtonComponent } from '../../../shared/components/info-button/info-button.component';

interface HoldingGroup {
    key: string;
    assetType: string;
    assetName: string;
    symbol: string;
    quantity: number;
    originalValue: number;
    actualValue: number;
    collectedValue: number;
    gainLossPercent: number | null;
    accounts: FundHoldingItem[];
    // Cuentas con Cantidad 0 (posición totalmente cerrada, ver GetFundHoldingsAsync): se
    // mantienen en `accounts` porque el total del grupo necesita su Valor de Origen/Actual
    // realizado (corrección 2026-09-10), pero desagregadas por cuenta ya no representan ninguna
    // tenencia actual — mostrarlas ahí solo agrega filas con "Cotización" en "—" y porcentajes de
    // "-100%" sin ninguna cuenta real detrás. El desglose por cuenta solo muestra estas.
    visibleAccounts: FundHoldingItem[];
}

// Fondos — Detalle (Fase 20, Flujo 5; selector de fondo movido a la barra de filtros compartida
// el 2026-09-10, mismo criterio que "Por tarjeta" — antes vivía suelto en el cuerpo de esta pantalla,
// fuera de la barra). El interruptor de agregado/desagregado desaparece (sección 8 del plan): la
// tabla siempre agrupa por activo, y cada fila se abre con un clic para ver el desglose por cuenta —
// mismo patrón que SharedExpenseDashboardComponent.toggleExpand.
@Component({
    selector: 'app-fund-report',
    standalone: true,
    imports: [LoadingComponent, NgIf, NgFor, NgClass, CurrencyFiatFormatPipe, CurrencyInvestmentFormatPipe, CurrencyQuoteFormatPipe, ChartComponent, InfoButtonComponent],
    templateUrl: './fund-report.component.html',
    styleUrl: './fund-report.component.css'
})
export class FundReportComponent {
    private readonly investmentReportService = inject(InvestmentReportService);
    private readonly chartTheme = inject(ChartThemeService);
    protected readonly reportContext = inject(ReportContextService);

    isLoadingDetail = true;
    detail: FundDetailReport | null = null;
    holdingGroups: HoldingGroup[] = [];
    expandedKey: string | null = null;

    compositionOptions: EChartsOption = {};
    evolutionOptions: EChartsOption = {};

    constructor() {
        // Switch "Incluir efectivo" (2026-09-10): ver comentario homólogo en
        // FundGeneralReportComponent — vive en la barra de filtros de reports-shell.
        effect(() => {
            const assetId = this.reportContext.currencyAssetId();
            const fundId = this.reportContext.selectedFundId();
            this.reportContext.includeCash();
            if (assetId == null || fundId == null) return;
            this.loadDetail(fundId, assetId);
        });
    }

    private loadDetail(fundId: number, assetId: number): void {
        this.isLoadingDetail = true;
        this.investmentReportService.getFundDetail(fundId, assetId, this.reportContext.includeCash()).subscribe(detail => {
            this.isLoadingDetail = false;
            this.detail = detail;
            this.holdingGroups = this.groupByAsset(detail.holdings);
            this.expandedKey = null;
            setTimeout(() => this.renderCharts(detail), 0);
        });
    }

    toggleExpand(key: string): void {
        this.expandedKey = this.expandedKey === key ? null : key;
    }

    // La columna «Cobrado» solo aparece si algún activo del fondo cobró algo.
    get hasCollected(): boolean {
        return this.holdingGroups.some(g => g.collectedValue !== 0);
    }

    private groupByAsset(holdings: FundHoldingItem[]): HoldingGroup[] {
        const map = new Map<string, HoldingGroup>();
        for (const h of holdings) {
            const key = `${h.assetType}|${h.assetName}|${h.symbol}`;
            let group = map.get(key);
            if (!group) {
                group = { key, assetType: h.assetType, assetName: h.assetName, symbol: h.symbol, quantity: 0, originalValue: 0, actualValue: 0, collectedValue: 0, gainLossPercent: null, accounts: [], visibleAccounts: [] };
                map.set(key, group);
            }
            group.quantity += h.quantity;
            group.originalValue += h.originalValue;
            group.actualValue += h.actualValue;
            group.collectedValue += h.collectedValue;
            group.accounts.push(h);
        }

        const groups = Array.from(map.values());
        for (const g of groups) {
            // plan-amortizaciones-bonos, Fase 9: lo cobrado de un bono se suma al valor actual.
            g.gainLossPercent = g.originalValue > 0 ? ((g.actualValue + g.collectedValue) / g.originalValue * 100) - 100 : null;
            g.visibleAccounts = g.accounts.filter(a => a.quantity !== 0);
        }
        // Mismo criterio que visibleAccounts, un nivel más arriba (2026-09-10): si TODAS las cuentas
        // de un activo están cerradas, la cantidad neta del grupo también da 0 — esa fila ya no
        // representa ninguna tenencia (Cotización "—", Valor Actual $0, -100% fijo) y su Valor de
        // Origen/Actual realizado sigue sumado en los totales de arriba (detail.originalValue/
        // actualValue, que no salen de holdingGroups), así que no se pierde nada al no listarla acá.
        return groups.filter(g => g.quantity !== 0).sort((a, b) => b.actualValue - a.actualValue);
    }

    private renderCharts(detail: FundDetailReport): void {
        this.renderComposition();
        this.renderEvolution(detail.valueSeries);
    }

    private renderComposition(): void {
        // El apartado para otros fondos llega en negativo en el día a día (plan-carteras-como-fondos): va en la tabla, no en los bloques.
        const items = this.holdingGroups.filter(g => g.actualValue > 0).map(g => ({ name: g.symbol, value: g.actualValue, gainLossPercent: g.gainLossPercent }));
        this.compositionOptions = this.chartTheme.treemapOptions(items, { formatValue: v => this.chartTheme.formatNumber(v, { maximumFractionDigits: 0 }) });
    }

    private renderEvolution(series: InvestmentValuePoint[]): void {
        const labels = series.map(s => new Date(s.month).toLocaleDateString('es-AR', { month: 'short', year: 'numeric' }));
        const values = series.map(s => s.value);
        // formatValue explícito (2026-09-10): sin esto, lineOptions cae a su formateador default en
        // "en-US" (coma como separador de miles) en vez de la convención es-AR del resto de la sección.
        const fmt = (v: number) => this.chartTheme.formatNumber(v, { maximumFractionDigits: 0 });
        // Ahora comparte fila con la composición (mitad de ancho, ver corrección 2026-09-10): 12
        // etiquetas de mes se superponen si se muestran todas — mismo ajuste que Panorama.
        this.evolutionOptions = this.chartTheme.lineOptions(labels, values, { colorIndex: 6, smooth: true, formatValue: fmt });
    }
}
