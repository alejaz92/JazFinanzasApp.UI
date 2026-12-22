// `GET api/Fund/withdrawals` (plan-carteras-como-fondos-v2, D4): lo que salió de un fondo hacia el día a día. En dólares.
export interface FundWithdrawal {
    fundTransferId: number;
    fundId: number;
    fundName: string;
    date: string;
    amountUsd: number;
    kind: 'CASH' | 'INVESTMENT';
    assetName: string | null;
    symbol: string | null;
    quantity: number | null;
    // false si el activo no tiene cotización a esa fecha: se lista pero vale cero.
    valued: boolean;
    note: string | null;
}
