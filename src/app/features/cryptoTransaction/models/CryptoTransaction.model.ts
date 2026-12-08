export interface CryptoTransaction {
    id: number;
    date:  Date;
    movementType: string;
    commerceType: string;
    expenseAsset?: string;
    expenseAccount?: string;
    expenseFund?: string;
    expenseAmount?: number;
    expenseQuote?: number;
    incomeAsset?: string;
    incomeAccount?: string;
    incomeFund?: string;
    incomeAmount?: number;
    incomeQuote?: number;
}