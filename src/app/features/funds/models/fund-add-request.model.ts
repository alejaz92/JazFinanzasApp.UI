import { FundCapBehavior, FundCapKind, FundHorizon, FundSplitRuleKind } from './fund.model';

// En el alta y en la edición, lo que no se manda conserva su valor (o toma el valor por defecto).
export interface FundAddRequest {
    name: string;
    horizon?: FundHorizon;
    capKind?: FundCapKind;
    capValue?: number | null;
    capBehavior?: FundCapBehavior;
    // El porcentaje de la regla va como fracción (3 % es 0,03); la pantalla lo muestra en porcentaje.
    splitRuleKind?: FundSplitRuleKind;
    splitRuleValue?: number | null;
    priority?: number;
    isArchived?: boolean;
}
