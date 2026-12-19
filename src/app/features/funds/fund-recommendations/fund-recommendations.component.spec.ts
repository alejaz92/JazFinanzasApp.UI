import { TestBed, discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';
import { of } from 'rxjs';
import { FundRecommendationsComponent, POLL_MS } from './fund-recommendations.component';
import { FundRecommendationService } from '../services/fund-recommendation.service';
import { FundRecommendation } from '../models/fund-recommendation.model';
import { FundSummary } from '../models/fund-summary.model';

const funds = [
    { fundId: 1, fundName: 'Día a día', isDefault: true },
    { fundId: 2, fundName: 'Jubilación', isDefault: false },
] as FundSummary[];

const recommendation = (overrides: Partial<FundRecommendation> = {}): FundRecommendation => ({
    id: 10, fundId: 2, trigger: 'ON_DEMAND', status: 'READY', queued: false, createdAt: '2026-12-08T12:00:00',
    generatedAt: '2026-12-08T12:02:00', isTrial: true, summary: 'Casi todo en efectivo.', errorMessage: null, rating: null, comment: null,
    options: [{
        id: 1, name: 'Índice amplio', symbol: 'SPY', assetTypeName: 'CEDEAR', why: 'Plazo largo.', risks: 'Puede bajar.',
        sources: [{ url: 'https://example.com/nota', title: 'Nota' }], followedAt: null, measurable: true, outcomes: [{ months: 3, changePct: 10 }],
    }],
    ...overrides,
});

describe('recomendaciones de los fondos', () => {
    let service: jasmine.SpyObj<FundRecommendationService>;
    const data = (items: FundRecommendation[], enabled = true, unavailable: 'NO_CREDIT' | 'BUDGET_REACHED' | null = null) => of({ enabled, monthlyBudgetUsd: 2, spentUsd: 0.54, unavailable, items });

    const create = () => {
        const fixture = TestBed.createComponent(FundRecommendationsComponent);
        fixture.componentRef.setInput('funds', funds);
        fixture.detectChanges();
        return fixture;
    };

    beforeEach(() => {
        service = jasmine.createSpyObj('FundRecommendationService', ['get', 'request', 'setFeedback', 'setFollowed']);
        service.get.and.returnValue(data([recommendation()]));
        service.request.and.returnValue(of({ id: 11 }));
        service.setFeedback.and.returnValue(of(undefined));
        service.setFollowed.and.returnValue(of(undefined));
        TestBed.configureTestingModule({ providers: [{ provide: FundRecommendationService, useValue: service }] });
    });

    it('muestra el aviso, las opciones con sus fuentes y cómo les fue; el día a día no aparece', () => {
        const text = create().nativeElement.textContent;

        expect(text).toContain('No es asesoramiento financiero');
        expect(text).toContain('en prueba');
        expect(text).toContain('Índice amplio');
        expect(text).toContain('Nota');
        expect(text).toContain('A 3 meses');
        expect(text).not.toContain('Día a día');
    });

    it('avisa que no hay saldo para Claude y no deja pedir', () => {
        service.get.and.returnValue(data([], true, 'NO_CREDIT'));
        const fixture = create();

        expect(fixture.nativeElement.textContent).toContain('No hay saldo para Claude');
        const ask: HTMLButtonElement = fixture.nativeElement.querySelector('button.btn-outline-primary');
        expect(ask.disabled).toBeTrue();
    });

    it('avisa que se llegó al tope del mes', () => {
        service.get.and.returnValue(data([], true, 'BUDGET_REACHED'));
        expect(create().nativeElement.textContent).toContain('tope de gasto del mes');
    });

    it('sin avisos cuando se puede pedir', () => {
        expect(create().nativeElement.textContent).not.toContain('No hay saldo para Claude');
    });

    it('al pedir vuelve a preguntar hasta que sale', fakeAsync(() => {
        service.get.and.returnValues(data([]), data([recommendation({ status: 'PENDING', options: [] })]), data([recommendation()]));
        const fixture = create();

        fixture.componentInstance.ask(2);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Buscando y comparando');

        tick(POLL_MS);
        fixture.detectChanges();
        expect(service.request).toHaveBeenCalledWith(2);
        expect(fixture.nativeElement.textContent).toContain('Índice amplio');
        discardPeriodicTasks();
    }));

    it('una en cola no consulta sin parar', fakeAsync(() => {
        service.get.and.returnValue(data([recommendation({ status: 'PENDING', queued: true, options: [] })]));
        const fixture = create();

        tick(POLL_MS * 3);

        expect(service.get).toHaveBeenCalledTimes(1);
        expect(fixture.nativeElement.textContent).toContain('esta noche');
    }));

    it('guarda la calificación y que la seguiste', () => {
        const component = create().componentInstance;
        const current = component.blocks[0].current!;

        component.rate(current, 1);
        component.toggleFollowed(current, current.options[0], true);

        expect(service.setFeedback).toHaveBeenCalledWith(10, 1, null);
        expect(service.setFollowed).toHaveBeenCalledWith(10, 1, true);
        expect(current.options[0].followedAt).not.toBeNull();
    });

    it('apagadas no deja pedir', () => {
        service.get.and.returnValue(data([], false));
        const fixture = create();

        expect(fixture.nativeElement.textContent).toContain('no están habilitadas');
        expect(fixture.nativeElement.textContent).not.toContain('Pedir opciones');
    });
});
