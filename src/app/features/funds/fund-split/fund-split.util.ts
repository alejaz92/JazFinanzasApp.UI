import { Fund } from '../models/fund.model';
import { FundAllocation, FundAllocationAmount } from '../models/fund-allocation.model';
import { activeFunds, sortFunds } from '../utils/fund-profile.util';

export interface SplitRow {
    fundId: number;
    name: string;
    suggested: number;
    amount: number | null;
    // Por qué ese monto y cuánto de él viene de extraordinarios (la propuesta del mes).
    reason: string | null;
    extraordinary: number;
}

// Una fila por cada fondo que puede recibir (todos los activos menos el del día a día), con lo sugerido ya puesto.
export function splitRows(allocation: FundAllocation, funds: Fund[]): SplitRow[] {
    return sortFunds(activeFunds(funds))
        .filter(f => !f.isDefault)
        .map(f => {
            const line = allocation.lines.find(l => l.fundId === f.id);
            const suggested = line?.suggestedUsd ?? 0;
            return { fundId: f.id, name: f.name, suggested, amount: suggested, reason: line?.reason ?? null, extraordinary: line?.extraordinaryUsd ?? 0 };
        });
}

export function splitTotal(rows: SplitRow[]): number {
    return Math.round(rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0) * 100) / 100;
}

// Por qué no se puede confirmar; null si se puede. Es lo mismo que rechaza el backend.
export function splitProblem(allocation: FundAllocation, rows: SplitRow[]): string | null {
    const total = splitTotal(rows);
    const extraordinary = allocation.kind === 'EXTRAORDINARY';
    if (rows.some(r => Number(r.amount) < 0)) return 'Los montos no pueden ser negativos.';
    if (!extraordinary && total <= 0) return 'No hay nada para apartar: podés saltear el mes.';
    if (extraordinary && total > allocation.targetUsd) return 'Repartiste más que el ingreso.';
    if (total > allocation.freeCashUsd) return 'No hay tanto efectivo sin apartar en el día a día.';
    return null;
}

export function splitAmounts(rows: SplitRow[]): FundAllocationAmount[] {
    return rows.map(r => ({ fundId: r.fundId, amountUsd: Number(r.amount) || 0 }));
}
