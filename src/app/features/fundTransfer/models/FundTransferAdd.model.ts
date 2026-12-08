export interface FundTransferAdd {
    date:  Date;
    assetId: string;
    accountId: string;
    amount: number;
    expenseFundId: string;
    incomeFundId: string;    
}