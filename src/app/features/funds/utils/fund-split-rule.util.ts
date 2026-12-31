import { FundSplitRuleKind } from '../models/fund.model';

// Las reglas que se pueden elegir; la vieja INCOME_PCT se muestra como SPLIT_PCT.
export const SPLIT_RULE_LABELS: Record<Exclude<FundSplitRuleKind, 'INCOME_PCT'>, string> = {
    NONE: 'Ninguna',
    FIXED_USD: 'Un monto fijo en dólares',
    SPLIT_PCT: 'Un porcentaje de lo que se reparte',
    COMMON_SHARE: 'Una parte de lo que queda',
};

// Los porcentajes se escriben como 3 y viajan como 0,03. Se redondea para no arrastrar 0,030000000000000002.
export function percentToFraction(percent: number | null | undefined): number | null {
    if (percent == null || isNaN(percent)) return null;
    return Math.round(percent * 1e4) / 1e6;
}

export function fractionToPercent(fraction: number | null | undefined): number | null {
    if (fraction == null || isNaN(fraction)) return null;
    return Math.round(fraction * 1e6) / 1e4;
}

// Validación de la regla de un fondo, con los mismos límites que el backend. Devuelve el mensaje o null.
export function validateRule(kind: FundSplitRuleKind, value: number | null): string | null {
    if (kind === 'FIXED_USD' && !(value != null && value > 0)) return 'El monto fijo tiene que ser mayor que cero.';
    if (kind === 'SPLIT_PCT' && !(value != null && value > 0 && value <= 100)) return 'El porcentaje de lo que se reparte tiene que ser mayor que 0 y hasta 100.';
    return null;
}
