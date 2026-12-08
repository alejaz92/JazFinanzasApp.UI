import { NetWorthMonthlyPoint, NetWorthTotal } from './net-worth.model';

export interface DashboardSharedBalance {
    assetId: number;
    assetSymbol: string;
    net: number;
}

export interface DashboardThermometer {
    monthToDateAmount: number;
    previousMonthSameDayAmount: number;
    projectedMonthEndAmount: number;
    daysElapsed: number;
    daysInMonth: number;
    coveredByFunds?: number;
}

// Corrección 2026-09-08: se sacó 'PendingReimbursement' — un reintegro ya acreditado (lo único que
// ese ítem mostraba) es plata que ya es del usuario, sin nada pendiente de su parte; el usuario pidió
// acotar la bandeja a tarjetas por vencer y deudas/saldos que lo involucran directamente.
//
// Corrección 2026-09-08 (segunda vuelta): se sumó 'PersonDebt' — deudas de gastos sueltos
// (SharedExpense V1, sin Evento) que antes no entraban a la bandeja pese a ser "deuda relacionada
// conmigo" (lo que el usuario pidió en la ronda anterior).
//
// plan-alerta-cotizaciones, Fase 1: se suma 'StaleQuote' — un activo (o una familia entera) sin
// cotizar hace uno o más días. Es informativo, sin pantalla propia adonde ir (LinkId siempre null).
// plan-amortizaciones-bonos, Fase 6: se suma 'BondCollection' — un pago de bono ya ocurrido y todavía sin
// registrar (Title = símbolo, Date = fecha de pago, Amount = estimación total, null si el bono es indexado).
//
// plan-devoluciones-llm, Fase 10: se suman cinco tipos. CategorySpike / LargeMovement / MissingIncome son alertas por
// reglas fijas (Title = categoría, LinkId = id de la categoría). AssistantFinding es un hallazgo del asistente
// (FindingId para descartarlo o calificarlo desde la bandeja) y AssistantQualityReviewDue avisa que toca una revisión
// de calidad; estos dos solo llegan si el asistente está habilitado.
//
// plan-repartos-y-descuentos-faltantes.md, Fase 8: se suma 'CardPurchaseMismatch' — hay compras con tarjeta cuyas cuotas se pagaron por un monto que
// ningún reparto ni descuento explica (Detail trae la cantidad). Lleva a la pantalla "Compras que no cierran"; no usa LinkId.
//
// plan-gastos-recurrentes.md, Fase 9: se suma 'RecurringExpenseMissing' — un fijo que se paga desde una cuenta pasó su día habitual sin el pago
// cargado (Title = su nombre, LinkId = id de la ficha). Lleva a la ficha.
// Fase 18: 'RecurringPriceRise' (un fijo o suscripción subió, desde la marca de suba) y 'RecurringChargePending' (un cobro marcado como "no vino y
// no se sabe por qué" hace más de una semana). Los dos llevan a la ficha (LinkId).
// plan-carteras-como-fondos.md: 'FundReservesUnbacked' — hay más plata apartada en fondos que efectivo en el del día a día (Amount = lo que falta, en USD).
// 'FundAllocationPending' (el reparto del mes sin decidir) y 'ExtraordinaryIncomePending' (un ingreso sin contestar o sin repartir; LinkId = su id).
export type DashboardPendingKind = 'CardDue' | 'OpenSharedEvent' | 'PersonDebt' | 'TripWithoutRecentExpense' | 'StaleQuote' | 'BondCollection'
    | 'CategorySpike' | 'LargeMovement' | 'MissingIncome' | 'AssistantFinding' | 'AssistantQualityReviewDue' | 'CardPurchaseMismatch'
    | 'RecurringExpenseMissing' | 'RecurringPriceRise' | 'RecurringChargePending' | 'FundReservesUnbacked' | 'FundAllocationPending' | 'ExtraordinaryIncomePending';
export type DashboardPendingSeverity = 'info' | 'warning' | 'danger';

export interface DashboardPendingItem {
    kind: DashboardPendingKind;
    title: string;
    detail: string | null;
    amount: number | null;
    assetSymbol: string | null;
    date: string | null;
    linkId: number | null;
    // Solo para AssistantFinding.
    findingId: number | null;
    severity: DashboardPendingSeverity;
}

// plan-inicio-rapido.md (D2): el resumen de Inicio y del Panorama se pide en cuatro bloques por separado, para pintar cada uno apenas llega.
// El de patrimonio trae además la serie mensual, "hay cuentas" y los totales por moneda, que antes se pedían aparte (Monthly, ByAccount y General).
export interface DashboardNetWorth {
    referenceAssetSymbol: string;
    available: number;
    netWorthGross: number;
    netWorthNet: number;
    netWorthChangeVsPreviousMonth: number;
    // false si ninguna cuenta tiene movimientos: se muestra la guía de primer uso.
    hasAccounts: boolean;
    monthly: NetWorthMonthlyPoint[];
    totals: NetWorthTotal[];
}

export interface DashboardMonth {
    referenceAssetSymbol: string;
    monthResult: number;
    monthResultPreviousMonth: number;
    monthExpense: number;
    monthExpenseAverage: number;
    thermometer: DashboardThermometer;
    // Lo que pagaron los fondos; con "descontarlo" ya viene restado del resultado y del gasto.
    coveredByFunds?: number;
}

export interface DashboardCommitments {
    // Siempre en pesos, no en la moneda de referencia.
    cardsDueAmountInPesos: number;
    cardsNextDueDate: string | null;
    sharedBalances: DashboardSharedBalance[];
}

// Estado de carga de cada bloque: cada uno se muestra, falla y se reintenta por su cuenta.
export type BlockState = 'loading' | 'ready' | 'error';
