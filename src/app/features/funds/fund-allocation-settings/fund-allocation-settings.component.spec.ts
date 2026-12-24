import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FundAllocationSettingsComponent } from './fund-allocation-settings.component';
import { FundAllocationService } from '../services/fund-allocation.service';
import { FundService } from '../services/fund.service';
import { FundAllocationSettings } from '../models/fund-allocation-settings.model';
import { Fund } from '../models/fund.model';
import { ToastService } from '../../../core/services/toast.service';

const settings: FundAllocationSettings = {
    floorPct: 0.1, dailyFundWeight: null, contributionSource: 'AT_INCOME', extraordinaryAdds: true,
    extraordinarySplit: 'PRIORITY', commonAmountUsd: null
};
const fund = (id: number, overrides: Partial<Fund> = {}): Fund => ({
    id, name: `Fondo ${id}`, isDefault: false, purpose: 'OTHER', horizon: 'MEDIUM', priority: id, capKind: 'NONE', capValue: null, capBehavior: 'KEEP_RECEIVING',
    isArchived: false, splitRuleKind: 'NONE', splitRuleValue: null, extraordinaryPct: null, ...overrides
});

describe('FundAllocationSettingsComponent', () => {
    let fixture: ComponentFixture<FundAllocationSettingsComponent>;
    let component: FundAllocationSettingsComponent;
    let allocation: jasmine.SpyObj<FundAllocationService>;

    beforeEach(async () => {
        allocation = jasmine.createSpyObj('FundAllocationService', ['getSettings', 'updateSettings']);
        allocation.getSettings.and.returnValue(of({ ...settings }));
        allocation.updateSettings.and.callFake(s => of(s));
        const funds = jasmine.createSpyObj('FundService', ['getAllFunds']);
        funds.getAllFunds.and.returnValue(of([
            fund(1, { isDefault: true, priority: null }),
            fund(2, { splitRuleKind: 'INCOME_PCT', splitRuleValue: 0.03, extraordinaryPct: 0.3 }),
            fund(3, { isArchived: true, priority: null })
        ]));

        await TestBed.configureTestingModule({
            imports: [FundAllocationSettingsComponent],
            providers: [
                provideRouter([]),
                { provide: FundAllocationService, useValue: allocation },
                { provide: FundService, useValue: funds },
                { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(FundAllocationSettingsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('shows the minimum as a percentage and the savings funds only', () => {
        expect(component.floorPercent).toBe(10);
        expect(component.funds.map(f => f.id)).toEqual([2]);
        expect((fixture.nativeElement as HTMLElement).textContent).toContain('3 % de lo que cobrás');
    });

    it('asks for the weight of the day to day fund only when the extraordinary goes by priority', () => {
        const element = fixture.nativeElement as HTMLElement;
        expect(element.querySelector('#dailyFundWeight')).not.toBeNull();

        component.extraordinarySplit = 'FUND_PCT';
        fixture.detectChanges();
        expect(element.querySelector('#dailyFundWeight')).toBeNull();

        component.extraordinarySplit = 'MANUAL';
        fixture.detectChanges();
        expect(element.querySelector('#dailyFundWeight')).toBeNull();
    });

    it('sends the minimum as a fraction and drops the weight when it does not apply', () => {
        component.floorPercent = 15;
        component.dailyFundWeight = 3;
        component.extraordinarySplit = 'FUND_PCT';

        component.save();

        const sent = allocation.updateSettings.calls.mostRecent().args[0];
        expect(sent.floorPct).toBe(0.15);
        expect(sent.dailyFundWeight).toBeNull();
        expect(sent.extraordinarySplit).toBe('FUND_PCT');
    });

    it('does not save an invalid minimum', () => {
        component.floorPercent = 120;

        component.save();

        expect(component.error).toContain('entre 0 y 100');
        expect(allocation.updateSettings).not.toHaveBeenCalled();
    });
});
