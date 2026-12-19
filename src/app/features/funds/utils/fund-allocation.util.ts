import { ExtraordinaryIncome, FundAllocation, FundAllocationSource, FundAllocationWaitReason } from '../models/fund-allocation.model';

// Cada cuánto se consulta una propuesta que Claude está armando, y cuánto se espera antes de rendirse.
export const GENERATION_POLL_MS = 5_000;
export const GENERATION_MAX_MS = 3 * 60_000;

export const WAIT_REASON_TEXTS: Record<FundAllocationWaitReason, string> = {
    NO_CREDIT: 'No hay saldo para Claude: no se puede armar la propuesta del reparto ni las recomendaciones de inversión.',
    BUDGET_REACHED: 'Llegaste al tope de gasto del mes para Claude, así que no se puede armar la propuesta con él. El tope se renueva el día 1.',
    ASSISTANT_DISABLED: 'Tu usuario no tiene el asistente habilitado, así que Claude no puede armar la propuesta.',
    MONTH_NOT_READY: 'Falta cargar el resumen de alguna tarjeta del mes anterior: sin él, lo que sobró del mes sale inflado. Cuando se cargue, la propuesta sale sola.',
};

export const SOURCE_LABELS: Record<FundAllocationSource, string> = {
    CLAUDE: 'Propuesta de Claude',
    RULES: 'Propuesta por reglas: no tiene en cuenta cómo viene el mes',
};

export function waitReasonText(reason: FundAllocationWaitReason | null | undefined): string | null {
    return reason ? WAIT_REASON_TEXTS[reason] : null;
}

// Una propuesta en preparación puede estar: esperando un motivo, siendo armada ahora, o esperando la madrugada.
export type PreparationState = 'waiting' | 'generating' | 'overnight';

export function preparationState(allocation: Pick<FundAllocation, 'waitReason' | 'generating'>): PreparationState {
    if (allocation.waitReason) return 'waiting';
    return allocation.generating ? 'generating' : 'overnight';
}

// El botón de la propuesta por reglas solo aparece con un motivo de espera.
export function canProposeByRules(allocation: Pick<FundAllocation, 'status' | 'waitReason'>): boolean {
    return allocation.status === 'PREPARING' && !!allocation.waitReason;
}

// De una propuesta por reglas o de antes del plan el faltante se muestra como siempre; en una de Claude lo dice su aviso.
export function showsGapAlert(allocation: Pick<FundAllocation, 'source' | 'gapUsd'>): boolean {
    return allocation.source !== 'CLAUDE' && allocation.gapUsd > 0;
}

export function isSameMonth(a: string | Date, b: string | Date): boolean {
    const x = new Date(a);
    const y = new Date(b);
    return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth();
}

// "Entra en la propuesta de enero" o "Incluido en la propuesta de este mes"; null si los ajustes no lo dividen.
export function extraordinaryNote(income: Pick<ExtraordinaryIncome, 'status' | 'fundAllocationId' | 'proposalMonth'>,
    current: Pick<FundAllocation, 'id' | 'month'> | null, monthName: (month: string) => string): string | null {
    if (income.status !== 'CONFIRMED' || !income.proposalMonth) return null;
    const included = income.fundAllocationId != null && current?.id === income.fundAllocationId;
    if (included) return 'Incluido en la propuesta de este mes';
    if (current && isSameMonth(income.proposalMonth, current.month) && income.fundAllocationId != null) return 'Incluido en la propuesta de este mes';
    return `Entra en la propuesta de ${monthName(income.proposalMonth)}`;
}
