// Pagar con un fondo (plan-carteras-como-fondos, D10). Montos en dólares. Solo vincula: ningún saldo cambia.
export type FundCoverageTarget = 'TRANSACTION' | 'CARD_PURCHASE' | 'TRIP';

export interface FundCoverageSave {
    fundId: number;
    targetKind: FundCoverageTarget;
    targetId: number;
    // null cubre todo.
    amountUsd: number | null;
}

export interface FundCoverage extends FundCoverageSave {
    id: number;
    fundName: string;
    description: string;
    consumedUsd: number;
    // Cuotas que todavía no llegaron.
    committedUsd: number;
}

// Lo elegido en el formulario, antes de guardar.
export interface FundCoverSelection {
    fundId: number | null;
    amountUsd: number | null;
}

export const noCover = (): FundCoverSelection => ({ fundId: null, amountUsd: null });
