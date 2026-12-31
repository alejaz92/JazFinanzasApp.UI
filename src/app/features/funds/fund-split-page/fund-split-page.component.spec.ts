import { TestBed, discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { FundSplitPageComponent } from './fund-split-page.component';
import { FundSplitService } from '../services/fund-split.service';
import { ToastService } from '../../../core/services/toast.service';
import { FundSplit, SplitAccount, SplitAccountRow } from '../models/fund-split.model';
import { SPLIT_POLL_MS } from './fund-split-page.util';

const row = (key: string, kind: SplitAccountRow['kind'], pesos: number, dollars = 0): SplitAccountRow => ({
    key, kind, label: key, month: null, dueDate: null, dueDateEstimated: false, pesos, dollars, usd: pesos / 1000 + dollars,
    calculatedPesos: pesos, calculatedDollars: dollars, excluded: false, estimated: false, lastPaid: null, reason: null, detail: [],
});

const section = (...rows: SplitAccountRow[]) => ({ rows, totalUsd: rows.reduce((sum, r) => sum + r.usd, 0) });

// 1.000 USD libres (sin lo que ya es de los fondos), 300 sin pagar, 100 de día a día y 100 antes de cobrar.
const account = (overrides: Partial<SplitAccount> = {}): SplitAccount => ({
    date: '2027-01-12T00:00:00', pesosPerUsd: 1000, payDay: 6,
    freeCash: section(row('cash:1:1', 'CASH', 1_000_000)),
    unpaid: section(row('card:3:2026-12', 'CARD', 300_000)),
    daily: section(row('daily', 'DAILY', 100_000)),
    beforeIncome: section(row('card:4:2027-01', 'CARD', 100_000)),
    nextMonth: { month: '2027-02-01T00:00:00', shortfallPesos: 50_000, shortfallUsd: 50, keep: false },
    totalUsd: 500, claudeUnavailable: null, claudeCostUsd: 0.3, ...overrides,
});

const split = (overrides: Partial<FundSplit> = {}): FundSplit => ({
    id: 9, month: '2027-01-01T00:00:00', createdAt: '2027-01-12T00:00:00', confirmedAt: null, status: 'SUGGESTED', source: 'RULES',
    amountUsd: 500, freeCashUsd: 1000, explanation: null, warning: null, generating: false, lastError: null, claudeUnavailable: null,
    account: null, lines: [{ fundId: 2, fundName: 'Casa', suggestedUsd: 500, confirmedUsd: null, reason: 'Porque sí.' }], ...overrides,
});

describe('FundSplitPageComponent', () => {
    let service: jasmine.SpyObj<FundSplitService>;
    let accountValue: SplitAccount;
    let openValue: FundSplit | null;

    beforeEach(() => {
        localStorage.removeItem('jaz-split-currency');
        accountValue = account();
        openValue = null;
        service = jasmine.createSpyObj<FundSplitService>('FundSplitService',
            ['getAccount', 'getOpen', 'getHistory', 'start', 'retry', 'useRules', 'confirm', 'discard', 'getSettings', 'updateSettings']);
        service.getAccount.and.callFake(() => of(accountValue));
        service.getOpen.and.callFake(() => of(openValue));
        service.getHistory.and.returnValue(of({ splits: [], funds: [] }));
        service.start.and.returnValue(of(split()));
        service.confirm.and.returnValue(of(split({ status: 'CONFIRMED' })));
        service.useRules.and.returnValue(of(split()));
        service.retry.and.returnValue(of(split({ status: 'PREPARING', generating: true, lines: [] })));
        service.discard.and.returnValue(of(undefined));
        service.getSettings.and.returnValue(of({ salaryDay: null }));
        service.updateSettings.and.callFake(settings => of(settings));

        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                { provide: FundSplitService, useValue: service },
                { provide: ToastService, useValue: jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']) },
            ],
        });
    });

    function create() {
        const fixture = TestBed.createComponent(FundSplitPageComponent);
        fixture.detectChanges();
        const element: HTMLElement = fixture.nativeElement;
        const component = fixture.componentInstance;
        const edit = (key: string) => component.sections.flatMap(s => s.rows).find(r => r.row.key === key)!;
        const change = () => { component.refresh(); fixture.detectChanges(); };
        const button = (id: string) => element.querySelector<HTMLButtonElement>('#' + id)!;
        return { fixture, element, component, edit, change, button };
    }

    it('shows the account and what there is to split, without asking for anything', () => {
        const { element, component } = create();

        expect(component.total).toBe(500);
        expect(element.querySelector('#total')!.textContent).toContain('ARS 500.000,00');
        expect(element.querySelector('#totalUsd')!.textContent).toContain('USD 500,00');
        expect(element.querySelector('#claudeNote')!.textContent).toContain('0,30');
        expect(service.start).not.toHaveBeenCalled();
    });

    it('shows the totals in pesos or dollars, and remembers which', () => {
        const { fixture, element, button } = create();
        const freeCash = () => element.querySelector('#section-freeCash .card-header strong')!.textContent;
        expect(freeCash()).toContain('ARS 1.000.000,00');

        button('currency-USD').click();
        fixture.detectChanges();

        expect(freeCash()).toContain('USD 1.000,00');
        expect(element.querySelector('#total')!.textContent).toContain('USD 500,00');
        expect(localStorage.getItem('jaz-split-currency')).toBe('USD');
    });

    it('leaves a row out and changes an amount, and sends only what changed', () => {
        const { component, edit, change, button } = create();

        edit('card:3:2026-12').exclude = true;
        edit('daily').pesos = 150_000;
        edit('card:4:2027-01').pesos = 80_000;
        change();
        expect(component.total).toBe(770);

        button('rulesButton').click();
        expect(service.start).toHaveBeenCalledWith('RULES', {
            rows: [{ key: 'card:3:2026-12', exclude: true }, { key: 'card:4:2027-01', exclude: false, pesos: 80_000 }],
            dailyPesos: 150_000, keepNextMonth: false,
        });
    });

    it('keeps what next month is short of when asked', () => {
        const { component, change, button } = create();

        component.keepNextMonth = true;
        change();
        expect(component.total).toBe(450);

        button('claudeButton').click();
        expect(service.start).toHaveBeenCalledWith('CLAUDE', { rows: [], dailyPesos: null, keepNextMonth: true });
    });

    it('with nothing to split neither asks Claude nor uses the rules', () => {
        const { element, component, edit, change, button } = create();

        edit('card:3:2026-12').pesos = 900_000;
        change();

        expect(component.total).toBeLessThanOrEqual(0);
        expect(element.querySelector('#nothingToSplit')).not.toBeNull();
        expect(button('claudeButton').disabled).toBeTrue();
        expect(button('rulesButton').disabled).toBeTrue();
    });

    it('says why Claude cannot and leaves the rules', () => {
        accountValue = account({ claudeUnavailable: 'NO_CREDIT' });
        const { element, button } = create();

        expect(button('claudeButton').disabled).toBeTrue();
        expect(button('rulesButton').disabled).toBeFalse();
        expect(element.querySelector('#claudeNote')!.textContent).toContain('No hay saldo');
    });

    it('confirms the amounts of the proposal and goes back to the account', () => {
        openValue = split();
        const { element, button } = create();
        expect(element.textContent).toContain('Porque sí.');

        button('confirmButton').click();

        expect(service.confirm).toHaveBeenCalledWith(9, [{ fundId: 2, amountUsd: 500 }]);
        expect(service.getAccount).toHaveBeenCalledTimes(2);
    });

    it('does not confirm more than the free cash', () => {
        openValue = split({ freeCashUsd: 400 });
        const { element, button } = create();

        expect(button('confirmButton').disabled).toBeTrue();
        expect(element.querySelector('#problemBox')!.textContent).toContain('efectivo');
    });

    it('after a failure offers to retry or to use the rules', () => {
        openValue = split({ status: 'PREPARING', source: null, lines: [], lastError: 'La respuesta no vino completa.' });
        const { fixture, element, button } = create();
        expect(element.querySelector('#errorBox')!.textContent).toContain('no vino completa');

        button('useRulesButton').click();
        fixture.detectChanges();

        expect(service.useRules).toHaveBeenCalledWith(9);
        expect(element.querySelector('#confirmButton')).not.toBeNull();
    });

    it('asks again while Claude is working and shows the proposal when it is ready', fakeAsync(() => {
        openValue = split({ status: 'PREPARING', source: null, lines: [], generating: true });
        const { fixture, element } = create();
        expect(element.querySelector('#generatingBox')).not.toBeNull();

        openValue = split({ source: 'CLAUDE', explanation: 'Va así.' });
        tick(SPLIT_POLL_MS);
        fixture.detectChanges();

        expect(element.querySelector('#explanation')!.textContent).toContain('Va así.');
        tick(SPLIT_POLL_MS);
        expect(service.getOpen).toHaveBeenCalledTimes(2);
        discardPeriodicTasks();
    }));

    it('changes the pay day and keeps what had been corrected', () => {
        const { component, edit, change, button } = create();
        edit('card:3:2026-12').exclude = true;
        change();

        button('editPayDay').click();
        component.payDay = 10;
        component.savePayDay();

        expect(service.updateSettings).toHaveBeenCalledWith({ salaryDay: 10 });
        expect(service.getAccount).toHaveBeenCalledTimes(2);
        expect(edit('card:3:2026-12').exclude).toBeTrue();
        expect(component.total).toBe(800);
    });

    it('shows the new pay day while the account is being worked out again', () => {
        const { fixture, element, component, button } = create();
        const fresh = new Subject<SplitAccount>();
        service.getAccount.and.returnValue(fresh);

        button('editPayDay').click();
        component.payDay = 8;
        component.savePayDay();
        fixture.detectChanges();
        expect(element.querySelector('#payDay')!.textContent).toContain('Cobrás el día 8. Recalculando');

        fresh.next(account({ payDay: 8 }));
        fixture.detectChanges();
        expect(element.querySelector('#payDay')!.textContent).toContain('cobrás el día 8.');
        expect(element.querySelector('#payDay')!.textContent).not.toContain('Recalculando');
    });

    it('does not save a pay day that is not one', () => {
        const { component } = create();

        component.payDay = 31;
        component.savePayDay();

        expect(service.updateSettings).not.toHaveBeenCalled();
    });

    it('says when the account cannot be loaded', () => {
        service.getAccount.and.returnValue(throwError(() => ({ error: { message: 'No hay cotización.' } })));
        const { element } = create();

        expect(element.querySelector('#account')).toBeNull();
    });
});
