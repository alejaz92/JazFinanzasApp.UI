import { Fund } from '../models/fund.model';
import { activeFunds, capLabel, defaultCap, defaultHorizon, sortFunds } from './fund-profile.util';

const fund = (id: number, overrides: Partial<Fund> = {}): Fund => ({
    id, name: `Fondo ${id}`, isDefault: false, purpose: 'OTHER', horizon: 'MEDIUM', priority: null,
    capKind: 'NONE', capValue: null, isArchived: false, ...overrides,
});

describe('fund-profile.util', () => {
    it('proposes horizon and cap from the purpose', () => {
        expect(defaultHorizon('EMERGENCY')).toBe('ANYTIME');
        expect(defaultHorizon('TRAVEL')).toBe('SHORT');
        expect(defaultHorizon('HOME')).toBe('MEDIUM');
        expect(defaultHorizon('RETIREMENT')).toBe('LONG');
        expect(defaultCap('EMERGENCY')).toEqual({ capKind: 'MONTHS_OF_SPENDING', capValue: 3 });
        expect(defaultCap('TRAVEL')).toEqual({ capKind: 'NONE', capValue: null });
    });

    it('describes the cap', () => {
        expect(capLabel({ capKind: 'NONE', capValue: null })).toBe('Sin tope');
        expect(capLabel({ capKind: 'AMOUNT', capValue: 500 })).toBe('USD 500');
        expect(capLabel({ capKind: 'MONTHS_OF_SPENDING', capValue: 3 })).toBe('3 meses de gasto');
        expect(capLabel({ capKind: 'MONTHS_OF_SPENDING', capValue: 1 })).toBe('1 mes de gasto');
    });

    it('hides archived funds and puts the day to day one first', () => {
        const funds = [fund(1, { priority: 2 }), fund(2, { priority: 1 }), fund(3, { isDefault: true }), fund(4, { isArchived: true })];
        expect(sortFunds(activeFunds(funds)).map(f => f.id)).toEqual([3, 2, 1]);
    });
});
