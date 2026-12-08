// Contratos de `api/FundTransfer` (plan-carteras-como-fondos, D5 y D6).
export interface FundTransferInvestmentLine {
    accountId: number;
    assetId: number;
    quantity: number | null;
    fromFundId: number;
    toFundId: number | null;
}

export interface FundTransferCashLine {
    amountUsd: number | null;
    fromFundId: number;
    toFundId: number | null;
}

export interface FundTransferAdd {
    date: string;
    note?: string | null;
    investments: FundTransferInvestmentLine[];
    cash: FundTransferCashLine[];
}

export interface FundTransfer {
    id: number;
    date: string;
    kind: 'MANUAL' | 'REORGANIZATION';
    note: string | null;
    investments: {
        accountName: string;
        assetName: string;
        symbol: string;
        quantity: number;
        fromFundName: string;
        toFundName: string;
        unitCostUsd: number;
    }[];
    // Lo que cada fondo ganó (positivo) o dio (negativo) de efectivo apartado.
    cash: { fundName: string; amountUsd: number }[];
}

export type FundAssetGroup = 'CASH' | 'STOCKS' | 'CRYPTO_STABLE' | 'CRYPTO_VOLATILE' | 'FIXED_INCOME';

export interface FundHolding {
    accountId: number;
    accountName: string;
    assetId: number;
    assetName: string;
    symbol: string;
    group: FundAssetGroup;
    fundId: number;
    quantity: number;
    valueUsd: number;
}

export interface FundComposition {
    totalUsd: number;
    groups: Partial<Record<FundAssetGroup, number>>;
}

export interface FundReorganizationPreview {
    funds: { fundId: number; name: string; isDefault: boolean; before: FundComposition; after: FundComposition }[];
    // Por cuenta y activo, sumando todos los fondos: antes y después son iguales.
    balances: { accountName: string; symbol: string; before: number; after: number }[];
}

export interface FundReorganization {
    proposal: FundTransferAdd;
    notes: string[];
    holdings: FundHolding[];
    freeDollarsUsd: number;
    preview: FundReorganizationPreview;
}
