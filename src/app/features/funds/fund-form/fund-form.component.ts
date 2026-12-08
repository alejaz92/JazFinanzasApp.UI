import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { FundAddRequest } from '../models/fund-add-request.model';
import { FundPurpose } from '../models/fund.model';
import { HORIZON_LABELS, PURPOSE_LABELS, defaultCap, defaultHorizon } from '../utils/fund-profile.util';

// La ficha de un fondo (plan-carteras-como-fondos, D2), para el alta y la edición. La prioridad se cambia en la lista.
@Component({
    selector: 'app-fund-form',
    templateUrl: './fund-form.component.html',
    imports: [NgIf, NgFor, FormsModule, SubmitButtonComponent, CurrencyFiatFormatPipe]
})
export class FundFormComponent {
    @Input({ required: true }) model!: FundAddRequest;
    // Del fondo del día a día solo se cambia el nombre.
    @Input() isDefault = false;
    @Input() capUsd: number | null | undefined = null;
    @Input() submitting = false;
    @Input() submitLabel = 'Guardar';
    @Output() save = new EventEmitter<void>();

    readonly purposes = Object.entries(PURPOSE_LABELS)
        .filter(([value]) => value !== 'DAILY')
        .map(([value, label]) => ({ value, label }));
    readonly horizons = Object.entries(HORIZON_LABELS).map(([value, label]) => ({ value, label }));

    // El destino propone plazo y tope; después se pueden cambiar. Un tope ya puesto no se pisa.
    onPurposeChange(purpose: FundPurpose): void {
        this.model.horizon = defaultHorizon(purpose);
        if (!this.model.capKind || this.model.capKind === 'NONE') {
            Object.assign(this.model, defaultCap(purpose));
        }
    }
}
