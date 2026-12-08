export interface CryptoTransactionAdd {
    environment: string;
    date:  Date;
    movementType: string;
    commerceType: string;
    expenseAssetId?: string;
    expenseAccountId?: string;
    expenseFundId?: string;
    expenseQuantity?: number;
    expenseQuotePrice?: number;
    incomeAssetId?: string;
    incomeAccountId?: string;
    incomeFundId?: string;
    incomeQuantity?: number;
    incomeQuotePrice?: number;
}