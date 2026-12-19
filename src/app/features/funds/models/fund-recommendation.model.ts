// `GET api/FundRecommendation` (plan-carteras-como-fondos, D12): opciones armadas por el asistente con búsquedas en la web.
export interface FundRecommendations {
    // false si el asistente o las recomendaciones están apagados: no se puede pedir.
    enabled: boolean;
    monthlyBudgetUsd: number;
    spentUsd: number;
    // Por qué no se puede pedir ahora (plan-carteras-como-fondos-v2, D13); null si se puede.
    unavailable: 'NO_CREDIT' | 'BUDGET_REACHED' | null;
    // De la más nueva a la más vieja.
    items: FundRecommendation[];
}

export interface FundRecommendation {
    id: number;
    fundId: number;
    trigger: 'MONTHLY' | 'ON_DEMAND';
    status: 'PENDING' | 'READY' | 'FAILED';
    // Pendiente sin empezar: sale en la preparación de la noche.
    queued: boolean;
    createdAt: string;
    generatedAt: string | null;
    isTrial: boolean;
    summary: string | null;
    errorMessage: string | null;
    rating: number | null;
    comment: string | null;
    options: FundRecommendationOption[];
}

export interface FundRecommendationOption {
    id: number;
    name: string;
    symbol: string | null;
    assetTypeName: string;
    why: string;
    risks: string;
    sources: { url: string; title: string }[];
    followedAt: string | null;
    // false si no es un activo del catálogo: no se puede comparar sola.
    measurable: boolean;
    outcomes: { months: number; changePct: number }[];
}
