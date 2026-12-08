import { FundCapKind, FundHorizon, FundPurpose } from './fund.model';

// En el alta y en la edición, lo que no se manda conserva su valor (o toma el que propone el destino).
export interface FundAddRequest {
    name: string;
    purpose?: FundPurpose;
    horizon?: FundHorizon;
    capKind?: FundCapKind;
    capValue?: number | null;
    priority?: number;
    isArchived?: boolean;
}
