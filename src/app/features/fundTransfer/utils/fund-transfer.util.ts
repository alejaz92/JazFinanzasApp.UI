import { FundTransferCashLine, FundTransferInvestmentLine } from '../models/fund-transfer.model';

// Qué le falta a las líneas para poder mandarlas; null si están completas. El resto (saldos, respaldo) lo valida el backend.
export function incompleteLines(investments: FundTransferInvestmentLine[], cash: FundTransferCashLine[]): string | null {
    const lines = [
        ...investments.map(l => ({ from: l.fromFundId, to: l.toFundId, amount: l.quantity })),
        ...cash.map(l => ({ from: l.fromFundId, to: l.toFundId, amount: l.amountUsd })),
    ];
    if (lines.some(l => l.to == null)) return 'Falta elegir el fondo de destino en alguna línea.';
    if (lines.some(l => l.to === l.from)) return 'En alguna línea el origen y el destino son el mismo fondo.';
    if (lines.some(l => !(Number(l.amount) > 0))) return 'En alguna línea falta la cantidad o el monto.';
    return null;
}

// "Sacar" (plan-carteras-como-fondos-v2, Flujo 1): la línea de efectivo con la que arranca el movimiento, de un fondo al día a día y sin monto.
// `from` es el fondo del que se saca; sin él (el aviso de Inicio) se toma el de ahorro con más efectivo apartado.
// null si no hay de dónde sacar o el fondo no existe, y el movimiento arranca vacío como siempre.
export function withdrawalPrefill(
    funds: { id: number; isDefault: boolean }[],
    fundCash: { fundId: number; cashUsd: number }[],
    from: number | null,
): FundTransferCashLine | null {
    const daily = funds.find(f => f.isDefault);
    if (!daily) return null;
    let source: number | null = null;
    if (from != null) {
        source = funds.some(f => f.id === from && !f.isDefault) ? from : null;
    } else {
        const withCash = fundCash.filter(c => c.cashUsd > 0 && funds.some(f => f.id === c.fundId && !f.isDefault));
        source = withCash.sort((a, b) => b.cashUsd - a.cashUsd)[0]?.fundId ?? null;
    }
    return source == null ? null : { fromFundId: source, toFundId: daily.id, amountUsd: null };
}
