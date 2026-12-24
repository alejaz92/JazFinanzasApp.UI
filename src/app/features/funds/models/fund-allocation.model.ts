// Contratos de `api/FundAllocation` (plan-carteras-como-fondos, D7 y D8). Todo en dólares.
import { FundCapBehavior } from './fund.model';

// PREPARING: el mes ya tiene su foto pero la propuesta todavía no está (se prepara de madrugada o espera un motivo).
export type FundAllocationStatus = 'PREPARING' | 'SUGGESTED' | 'CONFIRMED' | 'SKIPPED';
// Quién armó la propuesta; null en los repartos de antes del plan.
export type FundAllocationSource = 'CLAUDE' | 'RULES';
// Por qué una propuesta en preparación no se arma sola por ahora (plan-carteras-como-fondos-v2, D6).
export type FundAllocationWaitReason = 'ASSISTANT_DISABLED' | 'NO_CREDIT' | 'BUDGET_REACHED' | 'MONTH_NOT_READY';
export type FundAllocationKind = 'MONTHLY' | 'EXTRAORDINARY';

export interface FundAllocationLine {
    fundId: number;
    fundName: string;
    suggestedUsd: number;
    confirmedUsd: number | null;
    // Por qué ese monto, y cuánto de él viene de ingresos extraordinarios.
    reason?: string | null;
    extraordinaryUsd?: number;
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
    source?: FundAllocationSource | null;
    // El porqué de toda la propuesta y el aviso de cuando se aparta más de lo que sobra.
    explanation?: string | null;
    warning?: string | null;
    waitReason?: FundAllocationWaitReason | null;
    // Claude la está armando ahora: la pantalla consulta hasta que termine.
    generating?: boolean;
    lastError?: string | null;
    // Lo que suman los extraordinarios incluidos.
    extraordinaryUsd?: number;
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
    // La propuesta del mes que lo incluye, una vez que lo incluye.
    fundAllocationId?: number | null;
    // El mes de la propuesta en la que entra; null si los ajustes no dividen los extraordinarios.
    proposalMonth?: string | null;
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
        capBehavior: FundCapBehavior;
        valueUsd: number;
        monthsToCap: number | null;
    }[];
}
