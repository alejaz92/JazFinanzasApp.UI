import { FundAssetGroup, FundReorganizationPreview } from '../../fundTransfer/models/fund-transfer.model';

export const GROUP_LABELS: Record<FundAssetGroup, string> = {
    CASH: 'Efectivo',
    FIXED_INCOME: 'Renta fija y FCI',
    CRYPTO_STABLE: 'Cripto estable',
    STOCKS: 'Acciones y CEDEARs',
    CRYPTO_VOLATILE: 'Cripto volátil',
};

export interface PreviewFundRow {
    name: string;
    before: number;
    after: number;
    groups: { label: string; before: number; after: number }[];
}

// Cada fondo con su total y su detalle por tipo de activo, antes y después.
export function previewRows(preview: FundReorganizationPreview): PreviewFundRow[] {
    return preview.funds.map(fund => ({
        name: fund.name,
        before: fund.before.totalUsd,
        after: fund.after.totalUsd,
        groups: (Object.keys(GROUP_LABELS) as FundAssetGroup[])
            .filter(group => fund.before.groups[group] || fund.after.groups[group])
            .map(group => ({ label: GROUP_LABELS[group], before: fund.before.groups[group] ?? 0, after: fund.after.groups[group] ?? 0 })),
    }));
}

export function balancesUnchanged(preview: FundReorganizationPreview): boolean {
    return preview.balances.every(b => Math.abs(b.before - b.after) < 1e-8);
}
