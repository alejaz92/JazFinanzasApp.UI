import { Fund, FundCapKind, FundHorizon, FundPurpose } from '../models/fund.model';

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

export function capLabel(fund: Pick<Fund, 'capKind' | 'capValue'>): string {
    if (fund.capKind === 'NONE' || fund.capValue == null) return 'Sin tope';
    const value = fund.capValue.toLocaleString('es-AR');
    if (fund.capKind === 'AMOUNT') return `USD ${value}`;
    return fund.capValue === 1 ? '1 mes de gasto' : `${value} meses de gasto`;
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
