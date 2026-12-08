import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { FundCoverPanelComponent } from './fund-cover-panel.component';
import { FundCoverageService } from '../services/fund-coverage.service';
import { FundService } from '../services/fund.service';
import { ToastService } from '../../../core/services/toast.service';
import { FundCoverage } from '../models/fund-coverage.model';

const coverage: FundCoverage = {
    id: 1, fundId: 2, fundName: 'Vacaciones', description: 'Pasajes', targetKind: 'CARD_PURCHASE', targetId: 9, amountUsd: null,
    consumedUsd: 100, committedUsd: 500,
};

describe('FundCoverPanelComponent', () => {
    let service: jasmine.SpyObj<FundCoverageService>;

    beforeEach(() => {
        service = jasmine.createSpyObj<FundCoverageService>('FundCoverageService', ['getFor', 'save', 'remove']);
        service.getFor.and.returnValue(of(null));
        service.remove.and.returnValue(of(undefined));
        TestBed.configureTestingModule({
            providers: [
                { provide: FundCoverageService, useValue: service },
                { provide: FundService, useValue: { getFundCash: () => of([{ fundId: 2, fundName: 'Vacaciones', cashUsd: 80.567, committedUsd: 0, availableUsd: 80.567 }]) } },
                { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
            ]
        });
    });

    const render = () => {
        const fixture = TestBed.createComponent(FundCoverPanelComponent);
        fixture.componentRef.setInput('targetKind', 'CARD_PURCHASE');
        fixture.componentRef.setInput('targetId', 9);
        fixture.detectChanges();
        return fixture;
    };

    it('muestra lo usado y lo comprometido de algo que ya paga un fondo', () => {
        service.getFor.and.returnValue(of(coverage));
        const text = render().nativeElement.textContent;
        expect(text).toContain('Vacaciones');
        expect(text).toContain('comprometido');
    });

    it('si el fondo no alcanza, ofrece cubrir solo lo disponible', () => {
        service.save.and.returnValue(throwError(() => ({ error: { message: 'No alcanza' } })));
        const fixture = render();
        fixture.componentInstance.selection.fundId = 2;
        fixture.componentInstance.save();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('No alcanza');
        expect(fixture.nativeElement.textContent).toContain('Cubrir lo disponible');

        service.save.and.returnValue(of(coverage));
        fixture.componentInstance.save(fixture.componentInstance.fallbackUsd);
        expect(service.save).toHaveBeenCalledWith({ fundId: 2, targetKind: 'CARD_PURCHASE', targetId: 9, amountUsd: 80.56 });
    });

    it('quitar el fondo vuelve a ofrecer elegirlo', () => {
        service.getFor.and.returnValue(of(coverage));
        const fixture = render();
        fixture.componentInstance.remove();
        expect(service.remove).toHaveBeenCalledWith('CARD_PURCHASE', 9);
        expect(fixture.componentInstance.editing).toBeTrue();
    });
});
