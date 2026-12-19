import { FundHorizon, FundPurpose } from './fund.model';

// `GET api/Fund/summary` (plan-carteras-como-fondos, D11): todo en dólares y a la cotización de hoy.
export type FundSummaryGroup = 'CASH' | 'CRYPTO_STABLE' | 'FCI' | 'BONDS' | 'STOCKS' | 'CRYPTO_VOLATILE';

export interface FundSummary {
    fundId: number;
    fundName: string;
    isDefault: boolean;
    purpose: FundPurpose | null;
    horizon: FundHorizon | null;
    priority: number | null;
    totalUsd: number;
    investmentsUsd: number;
    // En el día a día, lo que queda después de lo que apartaron los otros.
    cashUsd: number;
    reserveUsd: number;
    committedUsd: number;
    availableUsd: number;
    holdings: { assetName: string; symbol: string; accountName: string; group: FundSummaryGroup; quantity: number; valueUsd: number }[];
    composition: { group: FundSummaryGroup; valueUsd: number; pct: number }[];
    deviations: string[];
    referenceNote: string | null;
    receivedThisYearUsd: number;
    usedThisYearUsd: number;
    // Lo que sacó hacia el día a día este año (plan-carteras-como-fondos-v2, D4).
    withdrawnThisYearUsd: number;
    monthlyPaceUsd: number;
    capUsd: number | null;
    missingToCapUsd: number | null;
    monthsToCap: number | null;
}

export const SUMMARY_GROUP_LABELS: Record<FundSummaryGroup, string> = {
    CASH: 'Efectivo',
    CRYPTO_STABLE: 'Cripto estable',
    FCI: 'FCI',
    BONDS: 'Bonos',
    STOCKS: 'Acciones y CEDEARs',
    CRYPTO_VOLATILE: 'Cripto volátil',
};

// Qué parte del tope ya está juntada, de 0 a 100; null sin tope.
export function capProgress(fund: Pick<FundSummary, 'capUsd' | 'missingToCapUsd'>): number | null {
    if (!fund.capUsd || fund.missingToCapUsd == null) return null;
    return Math.round(Math.max(0, Math.min(100, (1 - fund.missingToCapUsd / fund.capUsd) * 100)));
}
