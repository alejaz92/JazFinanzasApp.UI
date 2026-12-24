import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { FundAddRequest } from '../models/fund-add-request.model';
import { FundCapBehavior, FundPurpose, FundSplitRuleKind } from '../models/fund.model';
import { CAP_BEHAVIOR_HELP, CAP_BEHAVIOR_LABELS, HORIZON_LABELS, PURPOSE_LABELS, defaultCap, defaultHorizon } from '../utils/fund-profile.util';
import { SPLIT_RULE_LABELS, fractionToPercent, percentToFraction, validateRule } from '../utils/fund-split-rule.util';

// La ficha de un fondo (plan-carteras-como-fondos, D2), para el alta y la edición. La prioridad se cambia en la lista.
@Component({
    selector: 'app-fund-form',
    templateUrl: './fund-form.component.html',
    imports: [NgIf, NgFor, FormsModule, SubmitButtonComponent, CurrencyFiatFormatPipe]
})
export class FundFormComponent implements OnInit {
    @Input({ required: true }) model!: FundAddRequest;
    // Del fondo del día a día solo se cambia el nombre.
    @Input() isDefault = false;
    @Input() capUsd: number | null | undefined = null;
    @Input() submitting = false;
    @Input() submitLabel = 'Guardar';
    @Output() save = new EventEmitter<void>();

    // La regla del reparto (plan-carteras-como-fondos-v2, D2). En pantalla los porcentajes se escriben como 3; el modelo lleva 0,03.
    readonly ruleKinds = Object.entries(SPLIT_RULE_LABELS).map(([value, label]) => ({ value: value as FundSplitRuleKind, label }));
    ruleKind: FundSplitRuleKind = 'NONE';
    // Dólares con un monto fijo; porcentaje con "lo que cobrás".
    ruleValue: number | null = null;
    extraordinaryPercent: number | null = null;

    // Qué pasa al llegar al objetivo (plan-carteras-como-fondos-v3, Flujo 1): sigue recibiendo, por defecto, o deja de recibir.
    readonly capBehaviors = Object.entries(CAP_BEHAVIOR_LABELS).map(([value, label]) => ({ value: value as FundCapBehavior, label }));
    readonly capBehaviorHelp = CAP_BEHAVIOR_HELP;

    readonly purposes = Object.entries(PURPOSE_LABELS)
        .filter(([value]) => value !== 'DAILY')
        .map(([value, label]) => ({ value, label }));
    readonly horizons = Object.entries(HORIZON_LABELS).map(([value, label]) => ({ value, label }));

    ngOnInit(): void {
        this.ruleKind = this.model.splitRuleKind ?? 'NONE';
        this.ruleValue = this.ruleKind === 'INCOME_PCT' ? fractionToPercent(this.model.splitRuleValue) : this.model.splitRuleValue ?? null;
        this.extraordinaryPercent = fractionToPercent(this.model.extraordinaryPct) || null;
        this.syncRule();
    }

    onRuleKindChange(): void {
        this.ruleValue = null;
        this.syncRule();
    }

    // El mensaje que impide guardar, o null.
    get ruleError(): string | null {
        return this.isDefault ? null : validateRule(this.ruleKind, this.ruleValue, this.extraordinaryPercent);
    }

    syncRule(): void {
        this.model.splitRuleKind = this.ruleKind;
        this.model.splitRuleValue = this.ruleKind === 'FIXED_USD' ? this.ruleValue
            : this.ruleKind === 'INCOME_PCT' ? percentToFraction(this.ruleValue) : null;
        // Sin porcentaje se manda 0: es la forma de borrar el que había.
        this.model.extraordinaryPct = percentToFraction(this.extraordinaryPercent) ?? 0;
    }

    onSubmit(): void {
        this.syncRule();
        if (this.ruleError) return;
        this.save.emit();
    }

    // El destino propone plazo y objetivo; después se pueden cambiar. Un objetivo ya puesto no se pisa.
    onPurposeChange(purpose: FundPurpose): void {
        this.model.horizon = defaultHorizon(purpose);
        if (!this.model.capKind || this.model.capKind === 'NONE') {
            Object.assign(this.model, defaultCap(purpose));
        }
    }
}
