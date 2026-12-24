import { Fund, FundCapBehavior, FundCapKind, FundHorizon, FundPurpose } from '../models/fund.model';

export const PURPOSE_LABELS: Record<FundPurpose, string> = {
    DAILY: 'Día a día',
    EMERGENCY: 'Emergencia',
    TRAVEL: 'Viajes',
    HOME: 'Casa',
    RETIREMENT: 'Jubilación',
    OTHER: 'Otro',
};

export const HORIZON_LABELS: Record<FundHorizon, string> = {
    ANYTIME: 'En cualquier momento',
    SHORT: 'Dentro de poco (hasta 2 años)',
    MEDIUM: 'En unos años (2 a 5)',
    LONG: 'A largo plazo (más de 5 años)',
};

// Mismos valores que propone `FundProfileRules` en el backend.
export function defaultHorizon(purpose: FundPurpose): FundHorizon {
    switch (purpose) {
        case 'DAILY':
        case 'EMERGENCY': return 'ANYTIME';
        case 'TRAVEL': return 'SHORT';
        case 'RETIREMENT': return 'LONG';
        default: return 'MEDIUM';
    }
}

export function defaultCap(purpose: FundPurpose): { capKind: FundCapKind; capValue: number | null } {
    return purpose === 'EMERGENCY' ? { capKind: 'MONTHS_OF_SPENDING', capValue: 3 } : { capKind: 'NONE', capValue: null };
}

// El objetivo de un fondo; con "Deja de recibir" (un tope) lo aclara.
export function capLabel(fund: Pick<Fund, 'capKind' | 'capValue' | 'capBehavior'>): string {
    if (fund.capKind === 'NONE' || fund.capValue == null) return 'Sin objetivo';
    const value = fund.capValue.toLocaleString('es-AR');
    const label = fund.capKind === 'AMOUNT' ? `USD ${value}` : fund.capValue === 1 ? '1 mes de gasto' : `${value} meses de gasto`;
    return fund.capBehavior === 'STOP' ? `${label} · tope` : label;
}

export const CAP_BEHAVIOR_LABELS: Record<FundCapBehavior, string> = {
    KEEP_RECEIVING: 'Sigue recibiendo, con menos prioridad',
    STOP: 'Deja de recibir',
};

export const CAP_BEHAVIOR_HELP: Record<FundCapBehavior, string> = {
    KEEP_RECEIVING: 'Cuando llega, su regla sigue y en lo que se reparte por prioridad pasa al final de la fila. Si la plata baja del objetivo, recupera su lugar.',
    STOP: 'Para algo con un monto justo, como una mudanza: se completa, se usa y se archiva.',
};

// Los cuatro estados de un fondo con objetivo (plan-carteras-como-fondos-v3, Flujo 5). `reached`: su plata llegó al objetivo.
export type CapState = 'GOAL_PENDING' | 'GOAL_REACHED' | 'CEILING_PENDING' | 'CEILING_FULL';

export function capState(capBehavior: FundCapBehavior, reached: boolean): CapState {
    if (capBehavior === 'STOP') return reached ? 'CEILING_FULL' : 'CEILING_PENDING';
    return reached ? 'GOAL_REACHED' : 'GOAL_PENDING';
}

// Los fondos que se ofrecen en los selectores: los archivados no.
export function activeFunds<T extends { isArchived?: boolean }>(funds: T[]): T[] {
    return funds.filter(f => !f.isArchived);
}

// El del día a día primero, después por prioridad.
export function sortFunds(funds: Fund[]): Fund[] {
    return [...funds].sort((a, b) =>
        Number(b.isDefault) - Number(a.isDefault)
        || (a.priority ?? Number.MAX_SAFE_INTEGER) - (b.priority ?? Number.MAX_SAFE_INTEGER)
        || a.id - b.id);
}
