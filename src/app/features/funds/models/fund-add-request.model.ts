import { FundCapBehavior, FundCapKind, FundHorizon, FundSplitRuleKind } from './fund.model';

// En el alta y en la edición, lo que no se manda conserva su valor (o toma el valor por defecto).
export interface FundAddRequest {
    name: string;
    horizon?: FundHorizon;
    capKind?: FundCapKind;
    capValue?: number | null;
    capBehavior?: FundCapBehavior;
    // El valor de la regla y los extraordinarios van como fracción (3 % es 0,03); la pantalla los muestra en porcentaje.
    splitRuleKind?: FundSplitRuleKind;
    splitRuleValue?: number | null;
    extraordinaryPct?: number | null;
    priority?: number;
    isArchived?: boolean;
}
