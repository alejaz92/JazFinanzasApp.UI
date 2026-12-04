import { Component, ElementRef, ViewChild, effect, inject } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import type { EChartsOption } from 'echarts';

import { IncomeExpenseService } from '../services/income-expense.service';
import { RecurringInventoryItem, RecurringReport, RecurringReportDetail, RecurringReportMonth } from '../models/recurring-report.model';
import { SpendingRow } from '../models/income-expense.model';
import { ReportContextService } from '../../../shared/services/report-context.service';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ChartComponent } from '../../../shared/components/chart/chart.component';
import { ChartThemeService } from '../../../shared/services/chart-theme.service';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { InfoButtonComponent } from '../../../shared/components/info-button/info-button.component';
import { SpendingRowsTableComponent } from '../../../shared/components/spending-rows-table/spending-rows-table.component';
import { currencySymbol, monthLabel } from '../../recurring-expenses/utils/recurring-expense.utils';

declare const bootstrap: any;

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
// En el gráfico por ficha, las que más costaron en la ventana van separadas y el resto junto.
const CHART_EXPENSES = 8;

// "Fijos y suscripciones" (plan-gastos-recurrentes.md, D13 y Flujo 6): cuánto cuesta por mes lo que se repite y por qué cambió. Mide por compra,
// como el Resumen del mes: fijo es todo lo que pertenece a una ficha, y variable, el resto del gasto.
@Component({
    selector: 'app-inc-exp-recurring-report',
    standalone: true,
    imports: [NgIf, NgFor, LoadingComponent, ChartComponent, CurrencyFiatFormatPipe, InfoButtonComponent, SpendingRowsTableComponent],
    templateUrl: './inc-exp-recurring-report.component.html'
})
export class IncExpRecurringReportComponent {
    private readonly incomeExpenseService = inject(IncomeExpenseService);
    private readonly chartTheme = inject(ChartThemeService);
    protected readonly reportContext = inject(ReportContextService);

    @ViewChild('drawerRef') private drawerRef?: ElementRef<HTMLElement>;
    private drawerInstance: any;

    isLoading = false;
    loadFailed = false;
    dataRequested = false;
    months = 24;
    report: RecurringReport | null = null;

    fixedVariableOptions: EChartsOption = {};
    byExpenseOptions: EChartsOption = {};

    // El panel lateral: una ficha, o lo fijo o lo variable de un mes.
    drawer: 'expense' | 'month' | null = null;
    isLoadingDrawer = false;
    detail: RecurringReportDetail | null = null;
    detailOptions: EChartsOption = {};
    drawerMonth: RecurringReportMonth | null = null;
    drawerFixed = true;
    drawerRows: SpendingRow[] = [];

    readonly monthLabel = monthLabel;
    readonly symbolOf = currencySymbol;

    constructor() {
        effect(() => {
            const assetId = this.reportContext.currencyAssetId();
            if (assetId != null) this.load(assetId);
        });
    }

    load(assetId: number): void {
        this.isLoading = true;
        this.dataRequested = true;
        this.incomeExpenseService.getRecurring(assetId, this.months).subscribe({
            next: (data) => {
                this.report = data;
                this.loadFailed = false;
                this.isLoading = false;
                setTimeout(() => this.renderCharts(), 0);
            },
            error: () => {
                this.report = null;
                this.loadFailed = true;
                this.isLoading = false;
            }
        });
    }

    retry(): void {
        const assetId = this.reportContext.currencyAssetId();
        if (assetId != null) this.load(assetId);
    }

    setMonths(months: number): void {
        if (this.months === months) return;
        this.months = months;
        this.retry();
    }

    get isEmpty(): boolean {
        return !!this.report && this.report.inventory.length === 0;
    }

    get active(): RecurringInventoryItem[] {
        return this.report?.inventory.filter(i => i.isActive) ?? [];
    }

    get cancelledItems(): RecurringInventoryItem[] {
        return this.report?.inventory.filter(i => !i.isActive) ?? [];
    }

    // Lo que cambió en un año sin contar lo que se sumó ni lo que se dio de baja: lo mismo, hoy contra entonces.
    get priceChange(): number | null {
        const basket = this.report?.summary.basket;
        if (!basket) return null;
        const sameThen = basket.yearAgoCost - basket.droppedYearAgoCost;
        return sameThen > 0 ? Math.round((basket.sameBasketToday - sameThen) / sameThen * 1000) / 10 : null;
    }

    nameOf(id: number): string {
        return this.report?.inventory.find(i => i.recurringExpenseId === id)?.name ?? '';
    }

    shortMonth(value: string): string {
        return `${SHORT_MONTHS[Number(value.substring(5, 7)) - 1]} ${value.substring(2, 4)}`;
    }

    statusLabel(status: string): string {
        switch (status) {
            case 'PENDING': return 'No vino y no se sabe por qué';
            case 'DEFERRED': return 'Atrasado: se espera en el próximo resumen';
            default: return 'Pago vencido';
        }
    }

    // ── Gráficos ──────────────────────────────────────────────────────────────────────────

    private renderCharts(): void {
        if (!this.report || this.isEmpty) return;
        const months = this.report.months;
        const labels = months.map(m => this.shortMonth(m.month));
        const axisLabel = this.chartTheme.surface.axisLabel;
        const money = (v: number) => this.chartTheme.formatNumber(v, { maximumFractionDigits: 0 });
        const share = (part: number, total: number) => total > 0 ? Math.round(part / total * 1000) / 10 : 0;

        // Fijo contra variable: barras al 100 %, con los montos en el tooltip.
        this.fixedVariableOptions = {
            color: [this.chartTheme.colorAt(0), this.chartTheme.colorAt(3)],
            legend: { top: 0, textStyle: { color: axisLabel } },
            grid: { left: 50, right: 20, top: 40, bottom: 40 },
            tooltip: {
                trigger: 'axis', ...this.chartTheme.tooltipDefaults(),
                formatter: (params: any) => {
                    const month = months[params[0].dataIndex];
                    return `${params[0].axisValue}<br>Fijo: ${money(month.fixed)} (${share(month.fixed, month.total)} %)` +
                        `<br>Variable: ${money(month.variable)} (${share(month.variable, month.total)} %)` +
                        (month.estimated > 0 ? `<br>Del fijo, esperado sin pagar: ${money(month.estimated)}` : '');
                }
            },
            xAxis: {
                type: 'category', data: labels,
                axisLabel: { color: axisLabel, interval: months.length > 12 ? 1 : 0 },
                axisLine: { lineStyle: { color: this.chartTheme.surface.axisLine } }
            },
            yAxis: {
                type: 'value', max: 100,
                axisLabel: { color: axisLabel, formatter: (v: number) => `${v} %` },
                splitLine: { lineStyle: { color: this.chartTheme.surface.splitLine } }
            },
            series: [
                { name: 'Fijo', type: 'bar', stack: 'total', data: months.map(m => share(m.fixed, m.total)) },
                { name: 'Variable', type: 'bar', stack: 'total', data: months.map(m => share(m.variable, m.total)) }
            ]
        } as EChartsOption;

        // Por ficha: las que más costaron en la ventana, y el resto junto.
        const totals = new Map<number, number>();
        months.forEach(m => m.byExpense.forEach(e => totals.set(e.recurringExpenseId, (totals.get(e.recurringExpenseId) ?? 0) + e.amount)));
        const top = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, CHART_EXPENSES).map(([id]) => id);
        const series = top.map(id => ({
            name: this.nameOf(id),
            values: months.map(m => m.byExpense.find(e => e.recurringExpenseId === id)?.amount ?? 0)
        }));
        if (totals.size > top.length)
            series.push({
                name: 'Otros',
                values: months.map(m => m.byExpense.filter(e => !top.includes(e.recurringExpenseId)).reduce((sum, e) => sum + e.amount, 0))
            });
        this.byExpenseOptions = this.chartTheme.stackedAreaOptions(labels, series, { formatValue: money });
    }

    // ── Panel lateral ─────────────────────────────────────────────────────────────────────

    openExpense(item: RecurringInventoryItem): void {
        const assetId = this.reportContext.currencyAssetId();
        if (assetId == null) return;
        this.drawer = 'expense';
        this.detail = null;
        this.isLoadingDrawer = true;
        this.openDrawer();
        this.incomeExpenseService.getRecurringDetail(assetId, item.recurringExpenseId).subscribe({
            next: (detail) => {
                this.detail = detail;
                this.isLoadingDrawer = false;
                const ordered = [...detail.months].reverse();
                this.detailOptions = this.chartTheme.lineOptions(ordered.map(m => this.shortMonth(m.month)), ordered.map(m => m.amountNative), {
                    formatValue: (v: number) => this.chartTheme.formatNumber(v, { maximumFractionDigits: 2 }),
                    colorIndex: 0
                });
            },
            error: () => this.isLoadingDrawer = false
        });
    }

    // Clic en una barra: lo que compone lo fijo o lo variable de ese mes.
    onFixedVariableClick(event: any): void {
        const month = this.report?.months[event?.dataIndex];
        const assetId = this.reportContext.currencyAssetId();
        if (!month || assetId == null) return;
        this.drawer = 'month';
        this.drawerMonth = month;
        this.drawerFixed = event.seriesName !== 'Variable';
        this.drawerRows = [];
        this.isLoadingDrawer = true;
        this.openDrawer();
        const [year, monthNumber] = month.month.substring(0, 7).split('-').map(Number);
        const next = monthNumber === 12 ? `${year + 1}-01-01` : `${year}-${String(monthNumber + 1).padStart(2, '0')}-01`;
        this.incomeExpenseService.getSpendingRows(assetId, month.month.substring(0, 10), next).subscribe({
            next: (rows) => {
                this.drawerRows = rows.filter(r => (r.recurringExpenseId != null) === this.drawerFixed);
                this.isLoadingDrawer = false;
            },
            error: () => this.isLoadingDrawer = false
        });
    }

    closeDrawer(): void {
        this.drawer = null;
        this.drawerInstance?.hide();
    }

    private openDrawer(): void {
        setTimeout(() => {
            const el = this.drawerRef?.nativeElement;
            if (!el) return;
            this.drawerInstance = bootstrap.Offcanvas.getOrCreateInstance(el);
            this.drawerInstance.show();
        });
    }
}
