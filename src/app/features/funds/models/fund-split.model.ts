// Contratos de `api/FundSplit` (plan-carteras-como-fondos-v4). Cada renglón en su moneda; `usd` es lo que pesa en el total.
import { FundAllocationHistory, FundAllocationSource, FundAllocationWaitReason } from './fund-allocation.model';

export type SplitRowKind = 'CASH' | 'RESERVED' | 'CARD' | 'RECURRING' | 'DAILY';

export interface SplitAccountRow {
    key: string;
    kind: SplitRowKind;
    label: string;
    month: string | null;
    dueDate: string | null;
    dueDateEstimated: boolean;
    pesos: number;
    dollars: number;
    usd: number;
    calculatedPesos: number;
    calculatedDollars: number;
    excluded: boolean;
    // Todavía no se sabe el monto real; `lastPaid` y `reason` dicen de dónde sale.
    estimated: boolean;
    lastPaid: number | null;
    reason: string | null;
    detail: { label: string; pesos: number; dollars: number; reason: string | null }[];
}

export interface SplitAccountSection {
    rows: SplitAccountRow[];
    totalUsd: number;
}

export interface SplitAccount {
    date: string;
    pesosPerUsd: number;
    payDay: number;
    freeCash: SplitAccountSection;
    unpaid: SplitAccountSection;
    daily: SplitAccountSection;
    beforeIncome: SplitAccountSection;
    nextMonth: { month: string; shortfallPesos: number; shortfallUsd: number; keep: boolean };
    // Dólares enteros; puede ser cero o negativo.
    totalUsd: number;
    claudeUnavailable: FundAllocationWaitReason | null;
    claudeCostUsd: number;
}

export interface SplitCorrection {
    key: string;
    exclude: boolean;
    pesos?: number;
    dollars?: number;
}

export interface SplitCorrections {
    rows: SplitCorrection[];
    dailyPesos: number | null;
    keepNextMonth: boolean;
}

export type FundSplitStatus = 'PREPARING' | 'SUGGESTED' | 'CONFIRMED' | 'DISCARDED';
export type FundSplitMode = 'RULES' | 'CLAUDE';

export interface FundSplitLine {
    fundId: number;
    fundName: string;
    suggestedUsd: number;
    confirmedUsd: number | null;
    reason: string | null;
}

export interface FundSplit {
    id: number;
    month: string;
    createdAt: string;
    confirmedAt: string | null;
    status: FundSplitStatus;
    source: FundAllocationSource | null;
    amountUsd: number;
    // Efectivo que todavía se puede apartar; solo en un reparto abierto.
    freeCashUsd: number;
    explanation: string | null;
    warning: string | null;
    generating: boolean;
    lastError: string | null;
    claudeUnavailable: FundAllocationWaitReason | null;
    // La cuenta de la que salió, como estaba entonces; null en la historia.
    account: SplitAccount | null;
    lines: FundSplitLine[];
}

export interface FundSplitHistory {
    splits: FundSplit[];
    funds: FundAllocationHistory['funds'];
}
