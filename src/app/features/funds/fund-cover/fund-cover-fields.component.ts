import { Component, Input, OnChanges, inject } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FundService } from '../services/fund.service';
import { FundCash } from '../models/fund.model';
import { FundCoverSelection } from '../models/fund-coverage.model';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';

// "Lo paga el fondo…": elige fondo y, si no es todo, hasta cuánto. Sin fondos además del día a día no se muestra nada.
let instances = 0;

@Component({
    selector: 'app-fund-cover-fields',
    templateUrl: './fund-cover-fields.component.html',
    imports: [NgFor, NgIf, FormsModule, CurrencyFiatFormatPipe]
})
export class FundCoverFieldsComponent implements OnChanges {
    private readonly fundService = inject(FundService);

    // Se edita en el lugar; pasar un objeto nuevo vuelve a pedir los disponibles.
    @Input({ required: true }) selection!: FundCoverSelection;
    // El monto en dólares de lo que se está cargando, si se conoce (gastos en dólares).
    @Input() estimateUsd: number | null = null;
    @Input() label = 'Lo paga el fondo… (opcional)';

    readonly uid = ++instances;
    funds: FundCash[] = [];

    ngOnChanges(changes: object): void {
        if (!('selection' in changes)) return;
        this.fundService.getFundCash().subscribe({
            next: funds => this.funds = funds,
            error: () => this.funds = []
        });
    }

    get selected(): FundCash | undefined {
        return this.funds.find(f => f.fundId === this.selection.fundId);
    }

    // Lo que se quiere cubrir no entra en lo disponible: el monto indicado, o si es todo, el estimado.
    get isShort(): boolean {
        const wanted = this.selection.amountUsd ?? this.estimateUsd;
        return !!this.selected && wanted != null && wanted > this.selected.availableUsd;
    }
}
