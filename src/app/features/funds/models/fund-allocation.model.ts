// Contratos de `api/FundAllocation` (plan-carteras-como-fondos, D7 y D8). Todo en dólares.
export type FundAllocationStatus = 'SUGGESTED' | 'CONFIRMED' | 'SKIPPED';
export type FundAllocationKind = 'MONTHLY' | 'EXTRAORDINARY';

export interface FundAllocationLine {
    fundId: number;
    fundName: string;
    suggestedUsd: number;
    confirmedUsd: number | null;
}

export interface FundAllocation {
    id: number;
    kind: FundAllocationKind;
    month: string;
    status: FundAllocationStatus;
    expectedIncomeUsd: number;
    incomeOverrideUsd: number | null;
    committedUsd: number;
    expectedVariableUsd: number;
    marginUsd: number;
    targetUsd: number;
    gapUsd: number;
    gapCategories: { name: string; aboveUsd: number }[];
    // Efectivo del día a día que todavía se puede apartar.
    freeCashUsd: number;
    lines: FundAllocationLine[];
}

export interface ExtraordinaryIncome {
    id: number;
    transactionId: number;
    date: string;
    className: string;
    detail: string | null;
    amountUsd: number;
    reason: string;
    // PENDING: sin contestar. CONFIRMED: aceptado y sin repartir.
    status: 'PENDING' | 'CONFIRMED';
}

export interface FundAllocationAmount {
    fundId: number;
    amountUsd: number;
}

export interface FundAllocationHistory {
    months: {
        month: string;
        kind: FundAllocationKind;
        status: FundAllocationStatus;
        suggestedUsd: number;
        confirmedUsd: number;
        monthResultUsd: number | null;
        fromExistingCashUsd: number | null;
    }[];
    funds: {
        fundId: number;
        fundName: string;
        monthlyUsd: number;
        yearlyUsd: number;
        capUsd: number | null;
        valueUsd: number;
        monthsToCap: number | null;
    }[];
}
