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
