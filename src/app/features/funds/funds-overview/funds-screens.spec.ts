import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FundsOverviewComponent } from './funds-overview.component';
import { FundsDetailComponent } from '../funds-detail/funds-detail.component';
import { FundService } from '../services/fund.service';
import { FundRecommendationService } from '../services/fund-recommendation.service';
import { AssetService } from '../../asset/services/asset.service';
import { FundSummary, capProgress } from '../models/fund-summary.model';

const fund = (fundId: number, fundName: string, overrides: Partial<FundSummary> = {}): FundSummary => ({
    fundId, fundName, isDefault: false, purpose: 'RETIREMENT', horizon: 'LONG', priority: 1, totalUsd: 500, investmentsUsd: 300,
    cashUsd: 200, reserveUsd: 200, committedUsd: 0, availableUsd: 200, holdings: [],
    composition: [{ group: 'STOCKS', valueUsd: 300, pct: 60 }], deviations: ['60 % en acciones y CEDEARs; referencia, nada.'],
    referenceNote: null, receivedThisYearUsd: 100, usedThisYearUsd: 0, withdrawnThisYearUsd: 40, monthlyPaceUsd: 50, capUsd: 1000, missingToCapUsd: 500,
    monthsToCap: 10, ...overrides,
});

describe('pantalla de fondos', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '2' }) } } },
                {
                    provide: FundService, useValue: {
                        getSummary: () => of([fund(1, 'Día a día', { isDefault: true, totalUsd: 1000 }), fund(2, 'Jubilación')]),
                        getFundValueHistory: () => of([]),
                        getWithdrawals: () => of([{ fundTransferId: 9, fundId: 2, fundName: 'Jubilación', date: '2026-03-10T00:00:00', amountUsd: 150, kind: 'CASH', assetName: null, symbol: null, quantity: null, valued: true, note: 'Pasaje a Bariloche' }]),
                    }
                },
                { provide: FundRecommendationService, useValue: { get: () => of({ enabled: true, monthlyBudgetUsd: 2, spentUsd: 0, unavailable: null, items: [] }) } },
                { provide: AssetService, useValue: { getReferenceAssets: () => of([]) } },
            ]
        });
    });

    it('muestra una tarjeta por fondo con el total, el tope y los desvíos', () => {
        const fixture = TestBed.createComponent(FundsOverviewComponent);
        fixture.detectChanges();
        expect(fixture.componentInstance.totalUsd).toBe(1500);
        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Jubilación');
        expect(text).toContain('referencia, nada');
        expect(text).toContain('10 meses');
    });

    it('cada fondo de ahorro tiene su "Sacar" y muestra lo sacado este año, sin "Comprometido"', () => {
        const fixture = TestBed.createComponent(FundsOverviewComponent);
        fixture.detectChanges();
        const links = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('a')).filter(a => a.textContent?.trim() === 'Sacar');
        expect(links.length).toBe(1);
        expect(links[0].getAttribute('href')).toContain('/fundTransfer/add?from=2');
        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Sacado este año');
        expect(text).not.toContain('Comprometido');
        expect(text).not.toContain('Usado este año');
    });

    it('en el detalle muestra la composición y lo que sacaste', () => {
        const fixture = TestBed.createComponent(FundsDetailComponent);
        fixture.detectChanges();
        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Acciones y CEDEARs');
        expect(text).toContain('Lo que sacaste');
        expect(text).toContain('Pasaje a Bariloche');
    });

    it('calcula el avance hacia el tope', () => {
        expect(capProgress({ capUsd: 1000, missingToCapUsd: 250 })).toBe(75);
        expect(capProgress({ capUsd: null, missingToCapUsd: null })).toBeNull();
    });
});
