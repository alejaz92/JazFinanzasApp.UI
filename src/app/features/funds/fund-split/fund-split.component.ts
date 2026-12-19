import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Fund } from '../models/fund.model';
import { FundAllocation, FundAllocationAmount } from '../models/fund-allocation.model';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { SplitRow, splitAmounts, splitProblem, splitRows, splitTotal } from './fund-split.util';

// Cuánto va a cada fondo, del mes o de un ingreso extraordinario: lo sugerido, editable.
@Component({
    selector: 'app-fund-split',
    templateUrl: './fund-split.component.html',
    imports: [NgFor, NgIf, FormsModule, SubmitButtonComponent, CurrencyFiatFormatPipe]
})
export class FundSplitComponent implements OnChanges {
    @Input({ required: true }) allocation!: FundAllocation;
    @Input({ required: true }) funds: Fund[] = [];
    @Input() saving = false;
    @Input() skipLabel = 'Saltear';
    // Con los extraordinarios "a mano": lo que entró y todavía hay que repartir entre los fondos.
    @Input() manualExtraordinaryUsd = 0;
    @Output() confirm = new EventEmitter<FundAllocationAmount[]>();
    @Output() skip = new EventEmitter<void>();

    rows: SplitRow[] = [];
    total = 0;
    problem: string | null = null;

    ngOnChanges(changes: object): void {
        // Que cambie "saving" no pisa lo que se escribió.
        if ('allocation' in changes || 'funds' in changes) {
            this.rows = splitRows(this.allocation, this.funds);
            this.refresh();
        }
    }

    refresh(): void {
        this.total = splitTotal(this.rows);
        this.problem = splitProblem(this.allocation, this.rows);
    }

    onConfirm(): void {
        if (this.saving || this.problem) return;
        this.confirm.emit(splitAmounts(this.rows));
    }
}
