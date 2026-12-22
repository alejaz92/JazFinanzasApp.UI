// De dónde sale la plata que se aparta cada mes (plan-carteras-como-fondos-v2, D3).
export type ContributionSource = 'AT_INCOME' | 'MONTH_END_SURPLUS' | 'EXTRAORDINARY_ONLY';
// Cómo se divide un ingreso extraordinario.
export type ExtraordinarySplit = 'FUND_PCT' | 'PRIORITY' | 'MANUAL';

export interface FundAllocationSettings {
    // Fracción de lo que se espera cobrar (0,10 es 10 %).
    floorPct: number;
    // Peso del día a día cuando un extraordinario se divide por prioridad; null: igual que la última prioridad.
    dailyFundWeight: number | null;
    contributionSource: ContributionSource;
    extraordinaryAdds: boolean;
    extraordinarySplit: ExtraordinarySplit;
    // Lo que se dividen los fondos con la regla "parte del monto común", en dólares.
    commonAmountUsd: number | null;
}
