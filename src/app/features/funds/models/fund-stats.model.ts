export interface FundStatsDTO {
    fundId: number;
    fundName: string;
    isDefault: boolean;
    originalValue: number;
    actualValue: number;
}

export interface FundHoldingDTO {
    assetType: string;
    assetName: string;
    symbol: string;
    accountName: string;
    quantity: number;
    originalValue: number;
    actualValue: number;
}

export interface FundDetailStatsDTO {
    fundId: number;
    fundName: string;
    originalValue: number;
    actualValue: number;
    holdings: FundHoldingDTO[];
}

export interface FundValueByDateDTO {
    date: Date;
    value: number;
}
