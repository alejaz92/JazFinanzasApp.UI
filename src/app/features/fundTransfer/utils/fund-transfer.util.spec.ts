import { incompleteLines, withdrawalPrefill } from './fund-transfer.util';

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

describe('withdrawalPrefill', () => {
    const funds = [{ id: 1, isDefault: true }, { id: 2, isDefault: false }, { id: 3, isDefault: false }];
    const fundCash = [{ fundId: 2, cashUsd: 50 }, { fundId: 3, cashUsd: 200 }, { fundId: 1, cashUsd: 900 }];

    it('con from precarga efectivo de ese fondo al día a día, sin monto', () => {
        expect(withdrawalPrefill(funds, fundCash, 2)).toEqual({ fromFundId: 2, toFundId: 1, amountUsd: null });
    });

    it('con from del día a día o de un fondo que no existe no precarga nada', () => {
        expect(withdrawalPrefill(funds, fundCash, 1)).toBeNull();
        expect(withdrawalPrefill(funds, fundCash, 99)).toBeNull();
    });

    it('sin from (aviso de Inicio) toma el fondo de ahorro con más efectivo', () => {
        expect(withdrawalPrefill(funds, fundCash, null)).toEqual({ fromFundId: 3, toFundId: 1, amountUsd: null });
    });

    it('sin from y sin efectivo apartado no precarga nada', () => {
        expect(withdrawalPrefill(funds, [{ fundId: 2, cashUsd: 0 }], null)).toBeNull();
    });
});
