import { FundReorganizationPreview } from '../../fundTransfer/models/fund-transfer.model';
import { balancesUnchanged, previewRows } from './fund-preview.util';

const preview: FundReorganizationPreview = {
    funds: [{
        fundId: 1, name: 'Jubilación', isDefault: false,
        before: { totalUsd: 0, groups: {} },
        after: { totalUsd: 150, groups: { STOCKS: 100, CASH: 50 } },
    }],
    balances: [{ accountName: 'Broker', symbol: 'SPY', before: 2, after: 2 }],
};

describe('fund-preview.util', () => {
    it('lists only the asset groups the fund has before or after', () => {
        expect(previewRows(preview)[0].groups).toEqual([
            { label: 'Efectivo', before: 0, after: 50 },
            { label: 'Acciones y CEDEARs', before: 0, after: 100 },
        ]);
    });

    it('notices a balance that would change', () => {
        expect(balancesUnchanged(preview)).toBeTrue();
        expect(balancesUnchanged({ ...preview, balances: [{ accountName: 'Broker', symbol: 'SPY', before: 2, after: 1 }] })).toBeFalse();
    });
});
