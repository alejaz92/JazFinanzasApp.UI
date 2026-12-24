export type FundPurpose = 'DAILY' | 'EMERGENCY' | 'TRAVEL' | 'HOME' | 'RETIREMENT' | 'OTHER';
export type FundHorizon = 'ANYTIME' | 'SHORT' | 'MEDIUM' | 'LONG';
export type FundCapKind = 'NONE' | 'AMOUNT' | 'MONTHS_OF_SPENDING';
// Qué pasa al llegar al objetivo (plan-carteras-como-fondos-v3): una meta sigue recibiendo, con menos prioridad; un tope deja de recibir.
export type FundCapBehavior = 'KEEP_RECEIVING' | 'STOP';
// Cuánto le toca a un fondo por mes (plan-carteras-como-fondos-v2, D2): nada, un monto fijo en dólares, una fracción de lo que
// se cobra o una parte del monto común.
export type FundSplitRuleKind = 'NONE' | 'FIXED_USD' | 'INCOME_PCT' | 'COMMON_SHARE';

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
    // Sin objetivo siempre es KEEP_RECEIVING y no se usa.
    capBehavior: FundCapBehavior;
    isArchived: boolean;
    // La regla del reparto. El valor son dólares (FIXED_USD) o una fracción (INCOME_PCT: 0,03 es 3 %); los extraordinarios, una fracción.
    splitRuleKind?: FundSplitRuleKind;
    splitRuleValue?: number | null;
    extraordinaryPct?: number | null;
    // El objetivo en dólares; solo viene al pedir un fondo.
    capUsd?: number | null;
}

// Lo que tiene de efectivo apartado cada fondo (`GET api/Fund/cash`).
export interface FundCash {
    fundId: number;
    fundName: string;
    cashUsd: number;
}
