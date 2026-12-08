import { Component, EventEmitter, Input, Output } from '@angular/core';

// La línea "cubierto por fondos" con su interruptor. El monto llega ya formateado (u oculto).
@Component({
    selector: 'app-covered-toggle',
    template: `
        <div class="d-flex flex-wrap align-items-center gap-3 small mb-3">
            <span><i class="bi-piggy-bank me-1"></i>Cubierto por fondos este mes: <strong>{{ amount }}</strong></span>
            <div class="form-check form-switch mb-0">
                <input class="form-check-input" type="checkbox" role="switch" id="excludeCovered" [checked]="excluded"
                    (change)="toggled.emit(!excluded)">
                <label class="form-check-label" for="excludeCovered">Descontarlo</label>
            </div>
        </div>
    `
})
export class CoveredToggleComponent {
    @Input({ required: true }) amount = '';
    @Input() excluded = false;
    @Output() toggled = new EventEmitter<boolean>();
}
