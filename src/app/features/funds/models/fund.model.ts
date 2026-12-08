export type FundPurpose = 'DAILY' | 'EMERGENCY' | 'TRAVEL' | 'HOME' | 'RETIREMENT' | 'OTHER';
export type FundHorizon = 'ANYTIME' | 'SHORT' | 'MEDIUM' | 'LONG';
export type FundCapKind = 'NONE' | 'AMOUNT' | 'MONTHS_OF_SPENDING';

export interface Fund {
    id: number;
    name: string;
    isDefault: boolean;
    purpose: FundPurpose;
    horizon: FundHorizon;
    // 1 es el primero; null en el fondo del día a día y en los archivados.
    priority: number | null;
    capKind: FundCapKind;
    // Dólares (AMOUNT) o meses (MONTHS_OF_SPENDING).
    capValue: number | null;
    isArchived: boolean;
    // El tope en dólares; solo viene al pedir un fondo.
    capUsd?: number | null;
}

// Lo que tiene de efectivo apartado cada fondo (`GET api/FundCoverage/funds`).
export interface FundCash {
    fundId: number;
    fundName: string;
    cashUsd: number;
    committedUsd: number;
    availableUsd: number;
}
