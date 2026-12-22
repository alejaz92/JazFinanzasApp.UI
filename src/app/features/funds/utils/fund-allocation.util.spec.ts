import { canProposeByRules, extraordinaryNote, preparationState, showsGapAlert, waitReasonText } from './fund-allocation.util';

describe('fund-allocation.util', () => {
    it('knows what a split in preparation is doing', () => {
        expect(preparationState({ waitReason: 'NO_CREDIT', generating: false })).toBe('waiting');
        expect(preparationState({ waitReason: null, generating: true })).toBe('generating');
        expect(preparationState({ waitReason: null, generating: false })).toBe('overnight');
        expect(preparationState({ generating: undefined })).toBe('overnight');
    });

    it('offers the proposal by rules only with a reason to wait', () => {
        expect(canProposeByRules({ status: 'PREPARING', waitReason: 'BUDGET_REACHED' })).toBeTrue();
        expect(canProposeByRules({ status: 'PREPARING', waitReason: null })).toBeFalse();
        expect(canProposeByRules({ status: 'SUGGESTED', waitReason: 'BUDGET_REACHED' })).toBeFalse();
    });

    it('gives a text for each reason', () => {
        for (const reason of ['NO_CREDIT', 'BUDGET_REACHED', 'ASSISTANT_DISABLED', 'MONTH_NOT_READY'] as const)
            expect(waitReasonText(reason)).toBeTruthy();
        expect(waitReasonText(null)).toBeNull();
    });

    it('shows the gap of always unless Claude made the proposal', () => {
        expect(showsGapAlert({ source: 'RULES', gapUsd: 10 })).toBeTrue();
        expect(showsGapAlert({ source: null, gapUsd: 10 })).toBeTrue();
        expect(showsGapAlert({ source: 'CLAUDE', gapUsd: 10 })).toBeFalse();
        expect(showsGapAlert({ source: 'RULES', gapUsd: 0 })).toBeFalse();
    });

    it('tells where a confirmed extraordinary income goes', () => {
        const name = (m: string) => new Date(m).getMonth() === 0 ? 'enero' : 'diciembre';
        const current = { id: 1, month: '2026-12-01T00:00:00' };
        expect(extraordinaryNote({ status: 'PENDING', proposalMonth: null }, current, name)).toBeNull();
        expect(extraordinaryNote({ status: 'CONFIRMED', proposalMonth: null }, current, name)).toBeNull();
        expect(extraordinaryNote({ status: 'CONFIRMED', fundAllocationId: 1, proposalMonth: '2026-12-01T00:00:00' }, current, name)).toBe('Incluido en la propuesta de este mes');
        expect(extraordinaryNote({ status: 'CONFIRMED', fundAllocationId: null, proposalMonth: '2026-12-01T00:00:00' }, current, name)).toBe('Entra en la propuesta de diciembre');
        expect(extraordinaryNote({ status: 'CONFIRMED', fundAllocationId: null, proposalMonth: '2027-01-01T00:00:00' }, current, name)).toBe('Entra en la propuesta de enero');
    });
});
