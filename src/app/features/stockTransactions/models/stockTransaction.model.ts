export interface StockTransaction {
    id: number;
    date:  Date;
    stockMovementType: string;
    commerceType: string;
    assetType: string;
    expenseAsset?: string;
    expenseAccount?: string;
    expenseFund?: string;
    expenseQuantity?: number;
    expenseQuotePrice?: number;
    incomeAsset?: string;
    incomeAccount?: string;
    incomeFund?: string;
    incomeQuantity?: number;
    incomeQuotePrice?: number;
}