import { Component, Input } from '@angular/core';
import { displayAmounts } from '../../utils/assistant.util';

// Un texto del asistente con sus montos y porcentajes redondeados. Para ocultar montos se le pasa el texto ya enmascarado.
@Component({
    selector: 'app-money-text',
    standalone: true,
    template: '{{ shown }}'
})
export class MoneyTextComponent {
    shown = '';

    @Input() set text(value: string | null | undefined) {
        this.shown = displayAmounts(value);
    }
}
