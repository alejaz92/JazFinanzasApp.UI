import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FundAllocationComponent } from './fund-allocation.component';
import { FundService } from '../services/fund.service';
import { FundAllocationService } from '../services/fund-allocation.service';
import { ToastService } from '../../../core/services/toast.service';
import { Fund } from '../models/fund.model';
import { ExtraordinaryIncome, FundAllocation } from '../models/fund-allocation.model';

const fund = (id: number, name: string, overrides: Partial<Fund> = {}): Fund => ({
    id, name, isDefault: false, purpose: 'OTHER', horizon: 'MEDIUM', priority: 1,
    capKind: 'NONE', capValue: null, isArchived: false, ...overrides,
});

const allocation = (overrides: Partial<FundAllocation> = {}): FundAllocation => ({
    id: 1, kind: 'MONTHLY', month: '2026-12-01T00:00:00', status: 'SUGGESTED', expectedIncomeUsd: 1500, incomeOverrideUsd: null,
    committedUsd: 1000, expectedVariableUsd: 580, marginUsd: -80, targetUsd: 150, gapUsd: 230,
    gapCategories: [{ name: 'Salud', aboveUsd: 48 }], freeCashUsd: 1000,
    lines: [{ fundId: 2, fundName: 'Emergencias', suggestedUsd: 150, confirmedUsd: null }], ...overrides,
});

const income = (): ExtraordinaryIncome => ({
    id: 7, transactionId: 70, date: '2026-12-02T00:00:00', className: 'Sueldo', detail: 'Aguinaldo', amountUsd: 500,
    reason: 'Dice aguinaldo', status: 'PENDING',
});

describe('FundAllocationComponent', () => {
    let service: jasmine.SpyObj<FundAllocationService>;

    beforeEach(() => {
        service = jasmine.createSpyObj<FundAllocationService>('FundAllocationService',
            ['getCurrent', 'getExtraordinary', 'getHistory', 'confirm', 'acceptExtraordinary', 'rejectExtraordinary']);
        service.getCurrent.and.returnValue(of(allocation()));
        service.getExtraordinary.and.callFake(() => of([income()]));
        service.getHistory.and.returnValue(of({ months: [], funds: [] }));
        service.confirm.and.returnValue(of(allocation({ status: 'CONFIRMED' })));
        service.acceptExtraordinary.and.returnValue(of(allocation({ id: 2, kind: 'EXTRAORDINARY', targetUsd: 500 })));
        service.rejectExtraordinary.and.returnValue(of(undefined));

        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                { provide: FundAllocationService, useValue: service },
                { provide: FundService, useValue: { getAllFunds: () => of([fund(1, 'Día a día', { isDefault: true }), fund(2, 'Emergencias')]) } },
                { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
            ]
        });
    });

    const render = () => {
        const fixture = TestBed.createComponent(FundAllocationComponent);
        fixture.detectChanges();
        return fixture;
    };

    it('muestra de dónde sale el margen, el faltante y la pregunta del extraordinario', () => {
        const text = render().nativeElement.textContent;
        expect(text).toContain('Margen');
        expect(text).toContain('Salud');
        expect(text).toContain('Sí, es extraordinario');
        expect(text).toContain('Saltear el mes');
    });

    it('confirma el mes y deja de ofrecer la edición', () => {
        const fixture = render();
        fixture.componentInstance.confirm([{ fundId: 2, amountUsd: 150 }]);
        fixture.detectChanges();
        expect(service.confirm).toHaveBeenCalledWith([{ fundId: 2, amountUsd: 150 }]);
        expect(fixture.nativeElement.textContent).not.toContain('Saltear el mes');
    });

    it('al decir que sí abre el reparto del ingreso', () => {
        const fixture = render();
        fixture.componentInstance.openExtraordinary(fixture.componentInstance.incomes[0]);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Queda en el día a día');
    });

    it('al decir que no, el ingreso sale de la lista', () => {
        const fixture = render();
        fixture.componentInstance.reject(fixture.componentInstance.incomes[0]);
        expect(fixture.componentInstance.incomes).toEqual([]);
    });
});
