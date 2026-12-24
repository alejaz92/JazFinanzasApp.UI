import { TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FundAllocationComponent } from './fund-allocation.component';
import { FundService } from '../services/fund.service';
import { FundAllocationService } from '../services/fund-allocation.service';
import { ToastService } from '../../../core/services/toast.service';
import { Fund } from '../models/fund.model';
import { ExtraordinaryIncome, FundAllocation, FundAllocationWaitReason } from '../models/fund-allocation.model';
import { FundAllocationSettings } from '../models/fund-allocation-settings.model';
import { GENERATION_MAX_MS, GENERATION_POLL_MS } from '../utils/fund-allocation.util';

const fund = (id: number, name: string, overrides: Partial<Fund> = {}): Fund => ({
    id, name, isDefault: false, purpose: 'OTHER', horizon: 'MEDIUM', priority: 1,
    capKind: 'NONE', capValue: null, capBehavior: 'KEEP_RECEIVING', isArchived: false, ...overrides,
});

const allocation = (overrides: Partial<FundAllocation> = {}): FundAllocation => ({
    id: 1, kind: 'MONTHLY', month: '2026-12-01T00:00:00', status: 'SUGGESTED', expectedIncomeUsd: 1500, incomeOverrideUsd: null,
    committedUsd: 1000, expectedVariableUsd: 580, marginUsd: -80, targetUsd: 150, gapUsd: 230,
    gapCategories: [{ name: 'Salud', aboveUsd: 48 }], freeCashUsd: 1000,
    lines: [{ fundId: 2, fundName: 'Emergencias', suggestedUsd: 150, confirmedUsd: null }], ...overrides,
});

const preparing = (overrides: Partial<FundAllocation> = {}): FundAllocation =>
    allocation({ status: 'PREPARING', lines: [], source: null, waitReason: null, generating: false, ...overrides });

const income = (overrides: Partial<ExtraordinaryIncome> = {}): ExtraordinaryIncome => ({
    id: 7, transactionId: 70, date: '2026-12-02T00:00:00', className: 'Sueldo', detail: 'Aguinaldo', amountUsd: 500,
    reason: 'Dice aguinaldo', status: 'PENDING', ...overrides,
});

const settings = (split: FundAllocationSettings['extraordinarySplit'] = 'PRIORITY'): FundAllocationSettings => ({
    floorPct: 0.1, dailyFundWeight: null, contributionSource: 'AT_INCOME', extraordinaryAdds: true, extraordinarySplit: split, commonAmountUsd: null,
});

describe('FundAllocationComponent', () => {
    let service: jasmine.SpyObj<FundAllocationService>;
    let currentValue: FundAllocation | null;
    let incomes: ExtraordinaryIncome[];
    let settingsValue: FundAllocationSettings;

    beforeEach(() => {
        currentValue = allocation();
        incomes = [income()];
        settingsValue = settings();
        service = jasmine.createSpyObj<FundAllocationService>('FundAllocationService',
            ['getCurrent', 'getExtraordinary', 'getHistory', 'getSettings', 'confirm', 'recalculate', 'proposeByRules', 'decideExtraordinary']);
        service.getCurrent.and.callFake(() => of(currentValue));
        service.getExtraordinary.and.callFake(() => of(incomes));
        service.getHistory.and.returnValue(of({ months: [], funds: [] }));
        service.getSettings.and.callFake(() => of(settingsValue));
        service.confirm.and.returnValue(of(allocation({ status: 'CONFIRMED' })));
        service.recalculate.and.returnValue(of(preparing({ generating: true })));
        service.proposeByRules.and.returnValue(of(allocation({ source: 'RULES' })));
        service.decideExtraordinary.and.callFake((id, isExtraordinary) =>
            of(income({ id, status: isExtraordinary ? 'CONFIRMED' : 'PENDING', proposalMonth: '2026-12-01T00:00:00' })));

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
    const text = (fixture: ReturnType<typeof render>) => (fixture.nativeElement as HTMLElement).textContent ?? '';
    const find = (fixture: ReturnType<typeof render>, selector: string) => (fixture.nativeElement as HTMLElement).querySelector(selector);

    describe('una propuesta lista', () => {
        it('muestra de dónde sale el margen, el faltante y la pregunta del extraordinario', () => {
            const t = text(render());
            expect(t).toContain('Margen');
            expect(t).toContain('Salud');
            expect(t).toContain('Sí, es extraordinario');
            expect(t).toContain('Saltear el mes');
        });

        it('la de Claude lleva su rótulo, el porqué y el aviso, y no el faltante de siempre', () => {
            currentValue = allocation({ source: 'CLAUDE', explanation: 'El mes viene normal.', warning: 'Apartás más de lo que sobra.',
                lines: [{ fundId: 2, fundName: 'Emergencias', suggestedUsd: 150, confirmedUsd: null, reason: 'Es la prioridad más alta.' }] });
            const fixture = render();
            expect(find(fixture, '#sourceBadge')?.textContent).toContain('Propuesta de Claude');
            expect(find(fixture, '#explanation')?.textContent).toContain('El mes viene normal.');
            expect(find(fixture, '#warningBox')?.textContent).toContain('Apartás más de lo que sobra.');
            expect(find(fixture, '#gapBox')).toBeNull();
            expect(text(fixture)).toContain('Es la prioridad más alta.');
        });

        it('la de reglas lo dice y sigue mostrando el faltante como siempre', () => {
            currentValue = allocation({ source: 'RULES' });
            const fixture = render();
            expect(find(fixture, '#sourceBadge')?.textContent).toContain('no tiene en cuenta cómo viene el mes');
            expect(find(fixture, '#gapBox')?.textContent).toContain('Salud');
        });

        it('una de antes del plan se muestra como la de reglas', () => {
            currentValue = allocation({ source: null });
            const fixture = render();
            expect(find(fixture, '#sourceBadge')?.textContent).toContain('Propuesta por reglas');
            expect(find(fixture, '#gapBox')).not.toBeNull();
        });

        it('cada fondo dice cuánto de lo suyo es de un extraordinario', () => {
            currentValue = allocation({ source: 'CLAUDE', lines: [{ fundId: 2, fundName: 'Emergencias', suggestedUsd: 250, confirmedUsd: null, extraordinaryUsd: 100 }] });
            expect(text(render())).toMatch(/Incluye USD .{0,3}100/);
        });

        it('con los extraordinarios a mano, muestra lo que queda por repartir', () => {
            settingsValue = settings('MANUAL');
            currentValue = allocation({ source: 'CLAUDE', extraordinaryUsd: 500 });
            expect(text(render())).toContain('Por repartir de los ingresos extraordinarios');
        });

        it('sin los extraordinarios a mano no hay nada por repartir', () => {
            currentValue = allocation({ source: 'CLAUDE', extraordinaryUsd: 500 });
            expect(text(render())).not.toContain('Por repartir de los ingresos extraordinarios');
        });

        it('confirma el mes y deja de ofrecer la edición', () => {
            const fixture = render();
            fixture.componentInstance.confirm([{ fundId: 2, amountUsd: 150 }]);
            fixture.detectChanges();
            expect(service.confirm).toHaveBeenCalledWith([{ fundId: 2, amountUsd: 150 }]);
            expect(text(fixture)).not.toContain('Saltear el mes');
        });
    });

    describe('una propuesta que todavía no está', () => {
        it('sin motivo ni generación en curso, se prepara de madrugada y no hay botón', () => {
            currentValue = preparing();
            const fixture = render();
            expect(find(fixture, '#overnightBox')?.textContent).toContain('se prepara de madrugada');
            expect(find(fixture, '#rulesButton')).toBeNull();
            expect(find(fixture, '#recalculateButton')).toBeNull();
        });

        it('si el último intento falló, lo dice', () => {
            currentValue = preparing({ lastError: 'La respuesta no vino completa.' });
            expect(find(render(), '#overnightBox')?.textContent).toContain('La respuesta no vino completa.');
        });

        it('mientras Claude la arma, no hay botón', () => {
            currentValue = preparing({ generating: true });
            const fixture = render();
            expect(find(fixture, '#generatingBox')).not.toBeNull();
            expect(find(fixture, '#rulesButton')).toBeNull();
            fixture.destroy();
        });

        const reasons: [FundAllocationWaitReason, string][] = [
            ['NO_CREDIT', 'No hay saldo para Claude: no se puede armar la propuesta del reparto ni las recomendaciones de inversión.'],
            ['BUDGET_REACHED', 'tope de gasto del mes'],
            ['ASSISTANT_DISABLED', 'no tiene el asistente habilitado'],
            ['MONTH_NOT_READY', 'resumen de alguna tarjeta del mes anterior'],
        ];
        for (const [reason, expected] of reasons) {
            it(`con el motivo ${reason} lo explica y ofrece la propuesta por reglas`, () => {
                currentValue = preparing({ waitReason: reason });
                const fixture = render();
                expect(find(fixture, '#waitingBox')?.textContent).toContain(expected);
                const button = find(fixture, '#rulesButton') as HTMLButtonElement;
                expect(button).not.toBeNull();
                button.click();
                expect(service.proposeByRules).toHaveBeenCalled();
            });
        }

        it('con la propuesta por reglas la pantalla pasa a la propuesta', () => {
            currentValue = preparing({ waitReason: 'NO_CREDIT' });
            const fixture = render();
            fixture.componentInstance.proposeByRules();
            fixture.detectChanges();
            expect(find(fixture, '#waitingBox')).toBeNull();
            expect(find(fixture, '#sourceBadge')?.textContent).toContain('Propuesta por reglas');
        });

        it('consulta cada 5 segundos mientras Claude la arma y se detiene cuando está lista', fakeAsync(() => {
            currentValue = preparing({ generating: true });
            const fixture = render();
            expect(service.getCurrent).toHaveBeenCalledTimes(1);

            tick(GENERATION_POLL_MS);
            expect(service.getCurrent).toHaveBeenCalledTimes(2);

            currentValue = allocation({ source: 'CLAUDE', explanation: 'Lista.' });
            tick(GENERATION_POLL_MS);
            fixture.detectChanges();
            expect(service.getCurrent).toHaveBeenCalledTimes(3);
            expect(find(fixture, '#explanation')?.textContent).toContain('Lista.');

            tick(GENERATION_POLL_MS * 3);
            expect(service.getCurrent).toHaveBeenCalledTimes(3);
            fixture.destroy();
        }));

        it('se rinde a los 3 minutos y avisa que sigue de madrugada', fakeAsync(() => {
            currentValue = preparing({ generating: true });
            const fixture = render();

            tick(GENERATION_MAX_MS + GENERATION_POLL_MS);
            fixture.detectChanges();

            expect(fixture.componentInstance.pollTimedOut).toBeTrue();
            expect(text(fixture)).toContain('Está tardando más de lo normal');
            const calls = service.getCurrent.calls.count();
            tick(GENERATION_POLL_MS * 5);
            expect(service.getCurrent.calls.count()).toBe(calls);
            fixture.destroy();
            discardPeriodicTasks();
        }));
    });

    describe('recalcular', () => {
        it('pide confirmación antes de volver a llamar a Claude', () => {
            const fixture = render();
            const open = jasmine.createSpy('open');
            fixture.componentInstance.recalculateModal = { open } as never;

            fixture.componentInstance.askRecalculate();

            expect(open).toHaveBeenCalled();
            expect(service.recalculate).not.toHaveBeenCalled();
        });

        it('al confirmar, la pantalla pasa a esperar a Claude', fakeAsync(() => {
            const fixture = render();
            fixture.componentInstance.recalculate();
            fixture.detectChanges();
            expect(service.recalculate).toHaveBeenCalledWith(null);
            expect(find(fixture, '#generatingBox')).not.toBeNull();
            fixture.destroy();
            discardPeriodicTasks();
        }));
    });

    describe('los extraordinarios', () => {
        it('"Sí, es extraordinario" solo registra la respuesta y dice en qué propuesta entra', () => {
            const fixture = render();
            fixture.componentInstance.decide(fixture.componentInstance.incomes[0], true);
            fixture.detectChanges();
            expect(service.decideExtraordinary).toHaveBeenCalledWith(7, true);
            expect(text(fixture)).not.toContain('Repartirlo');
            expect(text(fixture)).toContain('Entra en la propuesta de diciembre');
        });

        it('uno que ya está en la propuesta de este mes lo dice', () => {
            incomes = [income({ status: 'CONFIRMED', fundAllocationId: 1, proposalMonth: '2026-12-01T00:00:00' })];
            expect(text(render())).toContain('Incluido en la propuesta de este mes');
        });

        it('uno confirmado con el mes ya decidido espera al mes siguiente', () => {
            currentValue = allocation({ status: 'CONFIRMED' });
            incomes = [income({ status: 'CONFIRMED', fundAllocationId: null, proposalMonth: '2027-01-01T00:00:00' })];
            expect(text(render())).toContain('Entra en la propuesta de enero');
        });

        it('"No, es común" saca el ingreso de la lista', () => {
            const fixture = render();
            fixture.componentInstance.decide(fixture.componentInstance.incomes[0], false);
            expect(service.decideExtraordinary).toHaveBeenCalledWith(7, false);
            expect(fixture.componentInstance.incomes).toEqual([]);
        });
    });
});
