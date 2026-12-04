// El reporte "Fijos y suscripciones" (plan-gastos-recurrentes.md, D13), espejo de RecurringReportDTOs del backend. Un monto sin "Native" está en la
// moneda elegida; uno "Native", en la de la ficha (`assetSymbol`).

export interface RecurringCurrencyCost {
    assetSymbol: string;
    monthlyCost: number;
}

/** monthlyCost = sameBasketToday + addedToday. */
export interface RecurringBasket {
    yearAgoMonth: string;
    yearAgoCost: number;
    droppedYearAgoCost: number;
    sameBasketToday: number;
    addedToday: number;
}

export interface RecurringSummary {
    activeCount: number;
    monthlyCost: number;
    annualProjection: number;
    byCurrency: RecurringCurrencyCost[];
    basket: RecurringBasket;
}

export interface RecurringExpenseAmount {
    recurringExpenseId: number;
    amount: number;
}

/** total = fixed + variable; estimated es la parte de fixed todavía sin pagar. */
export interface RecurringReportMonth {
    month: string;
    total: number;
    fixed: number;
    variable: number;
    estimated: number;
    byExpense: RecurringExpenseAmount[];
}

export interface RecurringInventoryItem {
    recurringExpenseId: number;
    name: string;
    category: string;
    source: 'CARD' | 'ACCOUNT';
    paidWith: string | null;
    frequency: string;
    assetSymbol: string;
    isActive: boolean;
    startMonth: string;
    endMonth: string | null;
    firstCostNative: number | null;
    currentCostNative: number | null;
    currentCost: number | null;
    changePct: number | null;
    change12MonthsPct: number | null;
    rises: number;
    drops: number;
    paidMonths: number;
    lifetimePaidNative: number;
    lifetimePaid: number;
    lastYearPaid: number;
}

export interface RecurringRise {
    recurringExpenseId: number;
    name: string;
    month: string;
    assetSymbol: string;
    previousNative: number;
    amountNative: number;
    pct: number;
    alerts: boolean;
}

export interface RecurringCancelled {
    recurringExpenseId: number;
    name: string;
    endMonth: string;
    monthlyCost: number;
}

export interface RecurringPending {
    recurringExpenseId: number;
    name: string;
    month: string;
    status: 'PENDING' | 'DEFERRED' | 'UNPAID';
}

export interface RecurringSignals {
    recentRises: RecurringRise[];
    mostExpensive: RecurringExpenseAmount[];
    cancelled: RecurringCancelled[];
    pending: RecurringPending[];
}

export interface RecurringReport {
    assetSymbol: string;
    currentMonth: string;
    summary: RecurringSummary;
    months: RecurringReportMonth[];
    inventory: RecurringInventoryItem[];
    signals: RecurringSignals;
}

export interface RecurringReportDetailMonth {
    month: string;
    state: 'Paid' | 'Estimated' | 'NoCharge' | 'NotCharged' | 'Unpaid';
    exceptionStatus: string | null;
    payments: number;
    converted: boolean;
    amountNative: number;
    amount: number;
    mark: 'Rise' | 'Drop' | null;
    pct: number | null;
}

export interface RecurringReportDetail {
    assetSymbol: string;
    item: RecurringInventoryItem;
    months: RecurringReportDetailMonth[];
}
