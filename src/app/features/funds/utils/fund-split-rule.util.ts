import { ContributionSource, ExtraordinarySplit } from '../models/fund-allocation-settings.model';
import { Fund, FundSplitRuleKind } from '../models/fund.model';

export const SPLIT_RULE_LABELS: Record<FundSplitRuleKind, string> = {
    NONE: 'Ninguna',
    FIXED_USD: 'Un monto fijo en dólares',
    INCOME_PCT: 'Un porcentaje de lo que cobrás',
    COMMON_SHARE: 'Una parte del monto común',
};

export const CONTRIBUTION_SOURCE_LABELS: Record<ContributionSource, string> = {
    AT_INCOME: 'Un monto al cobrar, todos los meses (aunque el mes cierre en rojo)',
    MONTH_END_SURPLUS: 'Lo que sobró al cierre del mes (nada si cerró en rojo)',
    EXTRAORDINARY_ONLY: 'Solo los ingresos extraordinarios',
};

export const EXTRAORDINARY_SPLIT_LABELS: Record<ExtraordinarySplit, string> = {
    FUND_PCT: 'Un porcentaje para cada fondo (lo que no se asigna queda en el día a día)',
    PRIORITY: 'Entero entre todos los fondos, por prioridad',
    MANUAL: 'A mano, en el momento',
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

// El peso del día a día solo cuenta cuando un extraordinario se divide por prioridad.
export function usesDailyWeight(split: ExtraordinarySplit): boolean {
    return split === 'PRIORITY';
}

// "USD 50 por mes", "3 % de lo que cobrás", "Una parte del monto común" o "Sin regla".
export function ruleLabel(fund: Pick<Fund, 'splitRuleKind' | 'splitRuleValue'>): string {
    switch (fund.splitRuleKind) {
        case 'FIXED_USD': return `USD ${(fund.splitRuleValue ?? 0).toLocaleString('es-AR')} por mes`;
        case 'INCOME_PCT': return `${(fractionToPercent(fund.splitRuleValue) ?? 0).toLocaleString('es-AR')} % de lo que cobrás`;
        case 'COMMON_SHARE': return 'Una parte del monto común';
        default: return 'Sin regla';
    }
}

// Lo que se muestra de los extraordinarios de un fondo: "30 %" o "—".
export function extraordinaryLabel(fund: Pick<Fund, 'extraordinaryPct'>): string {
    const percent = fractionToPercent(fund.extraordinaryPct);
    return percent ? `${percent.toLocaleString('es-AR')} %` : '—';
}

// Validación de la regla de un fondo, con los mismos límites que el backend. Devuelve el mensaje o null.
export function validateRule(kind: FundSplitRuleKind, value: number | null, extraordinaryPercent: number | null): string | null {
    if (kind === 'FIXED_USD' && !(value != null && value > 0)) return 'El monto fijo tiene que ser mayor que cero.';
    if (kind === 'INCOME_PCT' && !(value != null && value > 0 && value <= 100)) return 'El porcentaje de lo que cobrás tiene que ser mayor que 0 y hasta 100.';
    if (extraordinaryPercent != null && (extraordinaryPercent < 0 || extraordinaryPercent > 100))
        return 'El porcentaje de los extraordinarios tiene que estar entre 0 y 100.';
    return null;
}
