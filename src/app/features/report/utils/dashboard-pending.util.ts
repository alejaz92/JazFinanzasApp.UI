import { DashboardPendingItem, DashboardPendingKind, DashboardPendingSeverity } from '../models/dashboard.model';

// Metadatos y ruteo de cada tipo de pendiente del `DashboardService` (Fase 16) — un único lugar
// para las dos pantallas que muestran la bandeja "Requiere tu atención"/"Lo que necesita atención"
// (Panorama, Fase 17, e Inicio, Fase 18), para que no diverjan.
//
// plan-alerta-cotizaciones, Fase 1: 'StaleQuote' no tiene acción — es informativo, no hay pantalla
// adonde mandar a "resolverlo". `action: ''` hace que el badge no se muestre (ver pendingRoute).
const PENDING_META: Record<DashboardPendingKind, { icon: string; action: string }> = {
    CardDue: { icon: 'bi-credit-card', action: 'Pagar' },
    OpenSharedEvent: { icon: 'bi-people', action: 'Ver evento' },
    PersonDebt: { icon: 'bi-person', action: 'Ver deuda' },
    TripWithoutRecentExpense: { icon: 'bi-airplane', action: 'Cargar gasto' },
    StaleQuote: { icon: 'bi-graph-down-arrow', action: '' },
    BondCollection: { icon: 'bi-cash-coin', action: 'Registrar' },
    // plan-devoluciones-llm, Fase 12. Las tres alertas por reglas llevan al reporte donde se ve el detalle; el
    // hallazgo del asistente y el aviso de revisión no tienen pantalla adonde ir: el primero se resuelve con sus
    // propios botones (descartar, útil, no útil) y el segundo es una tarea que se hace fuera de la app.
    CategorySpike: { icon: 'bi-graph-up-arrow', action: 'Ver categorías' },
    LargeMovement: { icon: 'bi-exclamation-diamond', action: 'Ver categorías' },
    MissingIncome: { icon: 'bi-cash-stack', action: 'Ver ingresos' },
    AssistantFinding: { icon: 'bi-stars', action: '' },
    AssistantQualityReviewDue: { icon: 'bi-clipboard-check', action: '' },
    // plan-repartos-y-descuentos-faltantes.md, Fase 8: compras con tarjeta que no cierran; se explican en su propia pantalla.
    CardPurchaseMismatch: { icon: 'bi-calculator', action: 'Revisar' },
    // plan-gastos-recurrentes.md, Fase 9: el pago de un fijo de cuenta que todavía no se cargó; se registra desde su ficha.
    RecurringExpenseMissing: { icon: 'bi-calendar-x', action: 'Ver ficha' },
    // Fase 18: una suba de un fijo o suscripción, y un cobro que no vino y sigue sin resolver.
    RecurringPriceRise: { icon: 'bi-arrow-up-right-circle', action: 'Ver ficha' },
    RecurringChargePending: { icon: 'bi-question-circle', action: 'Resolver' },
    // plan-carteras-como-fondos, D3: se resuelve pasando plata apartada de vuelta al día a día.
    FundReservesUnbacked: { icon: 'bi-piggy-bank', action: 'Sacar de un fondo' },
    // plan-carteras-como-fondos-v4, D16: cobraste y falta pagar, ya se puede repartir, o todavía no repartiste en el mes.
    FundSplitUnpaid: { icon: 'bi-hourglass-split', action: 'Ver la cuenta' },
    FundSplitReady: { icon: 'bi-pie-chart', action: 'Repartir' },
    FundSplitReminder: { icon: 'bi-bell', action: 'Repartir' },
};

// Ícono/acción por default para un `kind` que el frontend todavía no conoce — evita que la bandeja
// entera deje de dibujarse si el backend empieza a mandar un tipo nuevo antes de que el frontend
// correspondiente esté deployado (plan-alerta-cotizaciones, T7: acá se deploya primero el frontend,
// pero esto además cubre el caso general para cualquier tipo futuro).
const UNKNOWN_META = { icon: 'bi-info-circle', action: '' };

export function pendingIcon(kind: DashboardPendingKind): string {
    return (PENDING_META[kind] ?? UNKNOWN_META).icon;
}

export function pendingAction(kind: DashboardPendingKind): string {
    return (PENDING_META[kind] ?? UNKNOWN_META).action;
}

// Color del badge/ícono según urgencia (`Severity` del backend, Fase 16 corrección): una tarjeta ya
// vencida se distingue de una que solo vence pronto, mismo criterio que la pantalla vieja de Inicio
// (alert-danger/alert-warning) — el resto de los tipos no tiene grados, quedan en "info".
const SEVERITY_CLASS: Record<DashboardPendingSeverity, string> = {
    info: 'bg-primary',
    warning: 'bg-warning text-dark',
    danger: 'bg-danger',
};

export function pendingBadgeClass(item: DashboardPendingItem): string {
    return SEVERITY_CLASS[item.severity];
}

// plan-inicio-rapido.md, D9: la bandeja de Inicio va plegada, así que su encabezado dice cuántos avisos hay y el color de la
// gravedad más alta (peligro > aviso > info) — para no esconder que hay algo urgente.
const SEVERITY_RANK: Record<DashboardPendingSeverity, number> = { info: 0, warning: 1, danger: 2 };

export function pendingSummary(items: DashboardPendingItem[]): { count: number; severity: DashboardPendingSeverity | null } {
    let worst: DashboardPendingSeverity | null = null;
    for (const item of items) {
        if (worst === null || (SEVERITY_RANK[item.severity] ?? 0) > SEVERITY_RANK[worst]) worst = item.severity;
    }
    return { count: items.length, severity: worst };
}

export function pendingSeverityBadgeClass(severity: DashboardPendingSeverity | null): string {
    return severity ? SEVERITY_CLASS[severity] : 'bg-secondary';
}

const SEVERITY_ICON_CLASS: Record<DashboardPendingSeverity, string> = {
    info: '',
    warning: 'text-warning',
    danger: 'text-danger',
};

export function pendingIconClass(item: DashboardPendingItem): string {
    return SEVERITY_ICON_CLASS[item.severity];
}

// Cada tipo de pendiente resuelve a la pantalla donde se atiende (sección 5.3 del plan): tarjeta a
// pagar y viaje tienen pantalla propia fuera de Reportes; el evento compartido vive en
// /shared-events/:id. PersonDebt (gastos sueltos, sin Evento) no tiene una pantalla por persona —
// /shared-expenses es la misma para las tres personas de la bandeja, igual que ya hacía el
// HomeComponent viejo con "Ver detalle de gastos compartidos".
//
// `null` (StaleQuote, o cualquier `kind` que este frontend todavía no conoce) significa "no hay
// adonde ir": la fila se dibuja sin link ni badge de acción (ver los templates de Inicio y Panorama).
// Parámetros de la ruta de la fila: "Sacar de un fondo" abre el movimiento con el día a día como destino.
export function pendingQueryParams(item: DashboardPendingItem): Record<string, string> | null {
    return item.kind === 'FundReservesUnbacked' ? { to: 'daily' } : null;
}

export function pendingRoute(item: DashboardPendingItem): string[] | null {
    switch (item.kind) {
        case 'CardDue': return ['/cardTransactions/pay'];
        case 'OpenSharedEvent': return ['/shared-events', String(item.linkId)];
        case 'PersonDebt': return ['/shared-expenses'];
        case 'TripWithoutRecentExpense': return ['/management/trips', String(item.linkId), 'detail'];
        case 'StaleQuote': return null;
        case 'BondCollection': return ['/stockTransactions/bond-collections'];
        case 'CardPurchaseMismatch': return ['/cardTransactions/mismatches'];
        case 'RecurringExpenseMissing':
        case 'RecurringPriceRise':
        case 'RecurringChargePending': return ['/recurring-expenses', String(item.linkId)];
        case 'FundReservesUnbacked': return ['/fundTransfer/add'];
        case 'FundSplitUnpaid':
        case 'FundSplitReady':
        case 'FundSplitReminder': return ['/management/fund/allocation'];
        case 'CategorySpike':
        case 'LargeMovement': return ['/report/inc-exp-by-category'];
        case 'MissingIncome': return ['/report/inc-income'];
        case 'AssistantFinding':
        case 'AssistantQualityReviewDue': return null;
        default: return null;
    }
}
