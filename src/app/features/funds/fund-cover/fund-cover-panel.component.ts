import { Component, Input, OnChanges, ViewChild, inject } from '@angular/core';
import { NgIf } from '@angular/common';
import { FundCoverageService } from '../services/fund-coverage.service';
import { FundCoverSelection, FundCoverage, FundCoverageTarget, noCover } from '../models/fund-coverage.model';
import { FundCoverFieldsComponent } from './fund-cover-fields.component';
import { ToastService } from '../../../core/services/toast.service';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';

// Con qué fondo se paga algo que ya existe (un egreso, una compra o un viaje): verlo, cambiarlo o quitarlo. Guarda por su cuenta.
@Component({
    selector: 'app-fund-cover-panel',
    templateUrl: './fund-cover-panel.component.html',
    imports: [NgIf, FundCoverFieldsComponent, SubmitButtonComponent, CurrencyFiatFormatPipe]
})
export class FundCoverPanelComponent implements OnChanges {
    private readonly coverageService = inject(FundCoverageService);
    private readonly toastService = inject(ToastService);

    @Input({ required: true }) targetKind!: FundCoverageTarget;
    @Input({ required: true }) targetId!: number;
    // Lo que se intentó al cargarlo y no se pudo, para reintentar desde acá.
    @Input() initialSelection: FundCoverSelection | null = null;
    @Input() initialError = '';

    @ViewChild(FundCoverFieldsComponent) fields?: FundCoverFieldsComponent;

    coverage: FundCoverage | null = null;
    selection: FundCoverSelection = noCover();
    loaded = false;
    editing = false;
    saving = false;
    error = '';

    ngOnChanges(changes: object): void {
        if (!('targetId' in changes) && !('targetKind' in changes)) return;
        this.error = this.initialError;
        this.selection = this.initialSelection ? { ...this.initialSelection } : noCover();
        this.load();
    }

    // Después de que el fondo rechazó el monto: cubrir justo lo que tiene.
    get fallbackUsd(): number {
        const available = this.fields?.selected?.availableUsd ?? 0;
        return Math.max(0, Math.floor(available * 100) / 100);
    }

    edit(): void {
        this.selection = { fundId: this.coverage?.fundId ?? null, amountUsd: this.coverage?.amountUsd ?? null };
        this.error = '';
        this.editing = true;
    }

    save(amountUsd: number | null = this.selection.amountUsd): void {
        const fundId = this.selection.fundId;
        if (this.saving || fundId == null) return;
        this.saving = true;
        this.error = '';
        this.coverageService.save({ fundId, targetKind: this.targetKind, targetId: this.targetId, amountUsd }).subscribe({
            next: coverage => {
                this.saving = false;
                this.coverage = coverage;
                this.editing = false;
                this.toastService.success(`Lo paga el fondo ${coverage.fundName}`);
            },
            error: err => {
                this.saving = false;
                this.error = err?.error?.message || 'No se pudo guardar con qué fondo se paga.';
            }
        });
    }

    remove(): void {
        if (this.saving) return;
        this.saving = true;
        this.coverageService.remove(this.targetKind, this.targetId).subscribe({
            next: () => {
                this.saving = false;
                this.coverage = null;
                this.selection = noCover();
                this.editing = true;
                this.toastService.success('Ya no lo paga ningún fondo');
            },
            error: err => {
                this.saving = false;
                this.error = err?.error?.message || 'No se pudo quitar el fondo.';
            }
        });
    }

    private load(): void {
        this.loaded = false;
        this.coverageService.getFor(this.targetKind, this.targetId).subscribe({
            next: coverage => {
                this.coverage = coverage;
                this.editing = !coverage;
                this.loaded = true;
            },
            error: () => this.error = 'No se pudo consultar con qué fondo se paga.'
        });
    }
}
