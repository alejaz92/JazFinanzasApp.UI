import { Component, Input } from '@angular/core';
import { NgClass, NgFor, NgIf } from '@angular/common';
import { Amount, AmountPart, splitAmounts } from '../../utils/assistant.util';

// Un texto del asistente con sus montos como etiquetas: violeta pesos, verde dólares, redondeados y con el monto exacto al pasar el
// mouse. Todo se pinta con interpolación (sin innerHTML). Para ocultar montos se le pasa el texto ya enmascarado.
@Component({
    selector: 'app-money-text',
    standalone: true,
    imports: [NgIf, NgFor, NgClass],
    template: `<ng-container *ngFor="let part of parts"><ng-container *ngIf="part.type === 'text'">{{ part.text }}</ng-container><span class="d-inline-flex rounded overflow-hidden small fw-semibold align-baseline text-nowrap" *ngIf="part.type === 'amounts'"><ng-container *ngFor="let a of amountsOf(part); let last = last"><span class="px-1" [ngClass]="a.currency === 'ARS' ? 'bg-primary-subtle text-primary-emphasis' : 'bg-success-subtle text-success-emphasis'" [title]="a.exact">{{ a.short }}</span>{{ last ? '' : ' ' }}</ng-container></span></ng-container>`
})
export class MoneyTextComponent {
    parts: AmountPart[] = [];

    @Input() set text(value: string | null | undefined) {
        this.parts = splitAmounts(value);
    }

    amountsOf(part: AmountPart): Amount[] {
        return part.type === 'amounts' ? part.amounts : [];
    }
}
