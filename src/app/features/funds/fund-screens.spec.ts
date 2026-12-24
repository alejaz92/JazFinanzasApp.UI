import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FundListComponent } from './fund-list/fund-list.component';
import { FundOrganizeComponent } from './fund-organize/fund-organize.component';
import { FundTransferAddComponent } from '../fundTransfer/fund-transfer-add/fund-transfer-add.component';
import { FundService } from './services/fund.service';
import { FundTransferService } from '../fundTransfer/services/fund-transfer.service';
import { FundReorganization } from '../fundTransfer/models/fund-transfer.model';
import { AssetService } from '../asset/services/asset.service';
import { ToastService } from '../../core/services/toast.service';
import { Fund } from './models/fund.model';

const fund = (id: number, name: string, overrides: Partial<Fund> = {}): Fund => ({
    id, name, isDefault: false, purpose: 'OTHER', horizon: 'MEDIUM', priority: 1,
    capKind: 'NONE', capValue: null, capBehavior: 'KEEP_RECEIVING', isArchived: false, ...overrides,
});

const funds = [
    fund(1, 'Día a día', { isDefault: true, purpose: 'DAILY', horizon: 'ANYTIME', priority: null }),
    fund(2, 'Jubilación', { purpose: 'RETIREMENT', horizon: 'LONG' }),
    fund(3, 'Viejo', { isArchived: true, priority: null }),
];

const reorganization = (): FundReorganization => ({
    proposal: {
        date: '2026-12-08',
        investments: [{ accountId: 5, assetId: 6, quantity: 2, fromFundId: 1, toFundId: 2 }],
        cash: [{ fromFundId: 1, toFundId: 2, amountUsd: 50 }],
    },
    notes: ['Una nota'],
    holdings: [{ accountId: 5, accountName: 'Broker', assetId: 6, assetName: 'SPDR', symbol: 'SPY', group: 'STOCKS', fundId: 1, quantity: 2, valueUsd: 100 }],
    freeDollarsUsd: 500,
    preview: {
        funds: [{ fundId: 2, name: 'Jubilación', isDefault: false, before: { totalUsd: 0, groups: {} }, after: { totalUsd: 100, groups: { STOCKS: 100 } } }],
        balances: [{ accountName: 'Broker', symbol: 'SPY', before: 2, after: 2 }],
    },
});

describe('pantallas de fondos', () => {
    let fundService: jasmine.SpyObj<FundService>;
    let transferService: jasmine.SpyObj<FundTransferService>;

    beforeEach(() => {
        fundService = jasmine.createSpyObj<FundService>('FundService', ['getAllFunds', 'getFundStats', 'getFundCash', 'updateFund']);
        fundService.getAllFunds.and.returnValue(of(funds));
        fundService.getFundStats.and.returnValue(of([{ fundId: 1, fundName: 'Día a día', isDefault: true, originalValue: 10, actualValue: 10 } as any]));
        fundService.getFundCash.and.returnValue(of([]));
        fundService.updateFund.and.returnValue(of(funds[1]));
        transferService = jasmine.createSpyObj<FundTransferService>('FundTransferService', ['getReorganization', 'previewReorganization']);
        transferService.getReorganization.and.callFake(() => of(reorganization()));

        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                { provide: FundService, useValue: fundService },
                { provide: FundTransferService, useValue: transferService },
                { provide: AssetService, useValue: { getReferenceAssets: () => of([]) } },
                { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
            ]
        });
    });

    it('lista los fondos sin movimientos y separa los archivados', () => {
        const fixture = TestBed.createComponent(FundListComponent);
        fixture.detectChanges();
        expect(fixture.componentInstance.rows.map(r => r.fund.id)).toEqual([1, 2]);
        expect(fixture.componentInstance.archived.map(r => r.fund.id)).toEqual([3]);
        expect(fixture.nativeElement.textContent).toContain('Jubilación');
    });

    it('cambia la prioridad mandando solo el nombre y la posición', () => {
        const fixture = TestBed.createComponent(FundListComponent);
        fixture.detectChanges();
        fixture.componentInstance.move(fixture.componentInstance.rows[1], 1);
        expect(fundService.updateFund).toHaveBeenCalledWith(2, { name: 'Jubilación', priority: 2 });
    });

    it('muestra la propuesta y no deja confirmar después de editar sin volver a mirar', () => {
        const fixture = TestBed.createComponent(FundOrganizeComponent);
        fixture.detectChanges();
        const component = fixture.componentInstance;
        expect(fixture.nativeElement.textContent).toContain('SPY');
        expect(fixture.nativeElement.textContent).toContain('Los saldos de tus cuentas no cambian');

        const open = spyOn(component.applyModal, 'open');
        component.onLinesChanged();
        component.onConfirm();
        expect(open).not.toHaveBeenCalled();

        transferService.previewReorganization.and.returnValue(of(reorganization().preview));
        component.onPreview();
        component.onConfirm();
        expect(open).toHaveBeenCalled();
    });

    it('arma un movimiento sin ofrecer fondos archivados', () => {
        const fixture = TestBed.createComponent(FundTransferAddComponent);
        fixture.detectChanges();
        expect(fixture.componentInstance.funds.map(f => f.id)).toEqual([1, 2]);
        expect(fixture.nativeElement.textContent).toContain('+ Agregar una inversión');
    });
});
