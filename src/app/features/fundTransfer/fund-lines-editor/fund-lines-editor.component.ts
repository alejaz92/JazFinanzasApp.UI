import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Fund, FundCash } from '../../funds/models/fund.model';
import { FundHolding, FundTransferCashLine, FundTransferInvestmentLine } from '../models/fund-transfer.model';
import { CurrencyInvestmentFormatPipe } from '../../../shared/pipes/currencyInvestmentFormat/currency-investment-format.pipe';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';

const keyOf = (accountId: number, assetId: number, fundId: number) => `${accountId}-${assetId}-${fundId}`;

// Las líneas de un movimiento entre fondos, para "Ordenar mis fondos" y para un movimiento suelto. Edita los arreglos que recibe.
@Component({
    selector: 'app-fund-lines-editor',
    templateUrl: './fund-lines-editor.component.html',
    imports: [NgIf, NgFor, FormsModule, CurrencyInvestmentFormatPipe, CurrencyFiatFormatPipe]
})
export class FundLinesEditorComponent implements OnChanges {
    @Input({ required: true }) funds: Fund[] = [];
    @Input({ required: true }) holdings: FundHolding[] = [];
    @Input({ required: true }) investments: FundTransferInvestmentLine[] = [];
    @Input({ required: true }) cash: FundTransferCashLine[] = [];
    // Efectivo apartado disponible por fondo, si se quiere mostrar.
    @Input() fundCash: FundCash[] = [];
    @Output() changed = new EventEmitter<void>();

    // El efectivo no se mueve como inversión: va en las líneas de efectivo, en dólares.
    options: { key: string; label: string }[] = [];
    private holdingByKey = new Map<string, FundHolding>();
    private fundNames = new Map<number, string>();

    ngOnChanges(): void {
        this.fundNames = new Map(this.funds.map(f => [f.id, f.name]));
        const movable = this.holdings.filter(h => h.group !== 'CASH');
        this.holdingByKey = new Map(movable.map(h => [keyOf(h.accountId, h.assetId, h.fundId), h]));
        this.options = movable.map(h => ({
            key: keyOf(h.accountId, h.assetId, h.fundId),
            label: `${h.symbol} · ${h.accountName} · ${this.fundName(h.fundId)}`,
        }));
    }

    holdingOf(line: FundTransferInvestmentLine): FundHolding | undefined {
        return this.holdingByKey.get(keyOf(line.accountId, line.assetId, line.fromFundId));
    }

    fundName(fundId: number): string {
        return this.fundNames.get(fundId) ?? '';
    }

    availableOf(fundId: number): number | null {
        if (this.funds.find(f => f.id === fundId)?.isDefault) return null;
        return this.fundCash.find(c => c.fundId === fundId)?.availableUsd ?? null;
    }

    addInvestment(key: string): void {
        const holding = this.holdingByKey.get(key);
        if (!holding) return;
        this.investments.push({
            accountId: holding.accountId, assetId: holding.assetId, fromFundId: holding.fundId,
            toFundId: null, quantity: holding.quantity,
        });
        this.changed.emit();
    }

    // Otra línea desde el mismo lugar, para repartir una cantidad entre dos fondos.
    split(index: number): void {
        const line = this.investments[index];
        this.investments.splice(index + 1, 0, { ...line, toFundId: null, quantity: null });
        this.changed.emit();
    }

    removeInvestment(index: number): void {
        this.investments.splice(index, 1);
        this.changed.emit();
    }

    addCash(): void {
        const daily = this.funds.find(f => f.isDefault);
        if (!daily) return;
        this.cash.push({ fromFundId: daily.id, toFundId: null, amountUsd: null });
        this.changed.emit();
    }

    removeCash(index: number): void {
        this.cash.splice(index, 1);
        this.changed.emit();
    }
}
