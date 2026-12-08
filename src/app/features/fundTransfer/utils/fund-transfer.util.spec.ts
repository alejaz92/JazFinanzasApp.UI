import { incompleteLines } from './fund-transfer.util';

const investment = { accountId: 1, assetId: 2, quantity: 3, fromFundId: 10, toFundId: 20 };
const cash = { amountUsd: 100, fromFundId: 10, toFundId: 20 };

describe('incompleteLines', () => {
    it('accepts complete lines', () => {
        expect(incompleteLines([investment], [cash])).toBeNull();
    });

    it('asks for a destination different from the origin', () => {
        expect(incompleteLines([{ ...investment, toFundId: null }], [])).toContain('destino');
        expect(incompleteLines([], [{ ...cash, toFundId: 10 }])).toContain('mismo fondo');
    });

    it('asks for a positive quantity or amount', () => {
        expect(incompleteLines([{ ...investment, quantity: null }], [])).toContain('cantidad');
        expect(incompleteLines([], [{ ...cash, amountUsd: 0 }])).toContain('monto');
    });
});
