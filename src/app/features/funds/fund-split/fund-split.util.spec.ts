import { Fund } from '../models/fund.model';
import { FundAllocation } from '../models/fund-allocation.model';
import { splitAmounts, splitProblem, splitRows, splitTotal } from './fund-split.util';

const fund = (id: number, overrides: Partial<Fund> = {}): Fund => ({
    id, name: `Fondo ${id}`, isDefault: false, purpose: 'OTHER', horizon: 'MEDIUM', priority: id,
    capKind: 'NONE', capValue: null, capBehavior: 'KEEP_RECEIVING', isArchived: false, ...overrides,
});

const allocation = (overrides: Partial<FundAllocation> = {}): FundAllocation => ({
    id: 1, kind: 'MONTHLY', month: '2026-12-01T00:00:00', status: 'SUGGESTED', expectedIncomeUsd: 1500, incomeOverrideUsd: null,
    committedUsd: 1000, expectedVariableUsd: 500, marginUsd: 0, targetUsd: 150, gapUsd: 150, gapCategories: [], freeCashUsd: 1000,
    lines: [{ fundId: 2, fundName: 'Fondo 2', suggestedUsd: 150, confirmedUsd: null }], ...overrides,
});

const funds = [fund(1, { isDefault: true }), fund(2), fund(3), fund(4, { isArchived: true })];

describe('fund-split.util', () => {
    it('offers every active fund but the day to day one, with the suggestion filled in', () => {
        const rows = splitRows(allocation(), funds);
        expect(rows.map(r => [r.fundId, r.amount])).toEqual([[2, 150], [3, 0]]);
        expect(splitTotal(rows)).toBe(150);
        expect(splitAmounts(rows)).toEqual([{ fundId: 2, amountUsd: 150 }, { fundId: 3, amountUsd: 0 }]);
    });

    it('does not confirm an empty month nor more than the free cash', () => {
        const rows = splitRows(allocation(), funds);
        expect(splitProblem(allocation(), rows)).toBeNull();
        expect(splitProblem(allocation({ freeCashUsd: 100 }), rows)).toContain('efectivo');
        rows[0].amount = 0;
        expect(splitProblem(allocation(), rows)).toContain('saltear');
    });

    it('lets an extraordinary income stay whole in the day to day fund, but not go over it', () => {
        const extraordinary = allocation({ kind: 'EXTRAORDINARY', targetUsd: 500 });
        const rows = splitRows(extraordinary, funds);
        rows[0].amount = null;
        expect(splitProblem(extraordinary, rows)).toBeNull();
        rows[0].amount = 600;
        expect(splitProblem(extraordinary, rows)).toContain('más que el ingreso');
    });
});
