import { Routes } from '@angular/router';
import { ReportsShellComponent } from './reports-shell/reports-shell.component';

export const reportRoutes: Routes = [
    {
        path: '',
        component: ReportsShellComponent,
        children: [
            // Fase 17: Panorama pasa a ser la pantalla de entrada de la sección (Flujo 1 del plan).
            { path: '', redirectTo: 'panorama', pathMatch: 'full' },
            {
                // Foto de hoy (indicadores, termómetro, línea de 12 meses) — no un rango elegible,
                // mismo criterio que Patrimonio.
                path: 'panorama',
                loadComponent: () => import('./panorama/panorama.component').then(m => m.PanoramaComponent),
                data: { usesPeriod: false }
            },
            {
                // Patrimonio es una foto de hoy + una serie fija de 12 meses, no un rango elegible —
                // el filtro de período de la barra de Reportes no le pega a ninguna de las 3 pantallas.
                path: 'networth-general',
                loadComponent: () => import('./net-worth-general-report/net-worth-general-report.component').then(m => m.NetWorthGeneralReportComponent),
                data: { usesPeriod: false }
            },
            {
                path: 'networth-by-account',
                loadComponent: () => import('./net-worth-by-account-report/net-worth-by-account-report.component').then(m => m.NetWorthByAccountReportComponent),
                data: { usesPeriod: false }
            },
            {
                path: 'networth-by-asset',
                loadComponent: () => import('./net-worth-by-asset-report/net-worth-by-asset-report.component').then(m => m.NetWorthByAssetReportComponent),
                data: { usesPeriod: false }
            },
            {
                // Ingresos y Egresos (Fase 13) — cada pantalla maneja su propio mes/año/ventana,
                // no el filtro de período compartido de la barra de Reportes (mismo criterio que Patrimonio).
                path: 'inc-exp-summary',
                loadComponent: () => import('./inc-exp-summary/inc-exp-summary-report.component').then(m => m.IncExpSummaryReportComponent),
                data: { usesPeriod: false, spendingMeasureFilter: true }
            },
            {
                path: 'inc-exp-evolution',
                loadComponent: () => import('./inc-exp-evolution/inc-exp-evolution-report.component').then(m => m.IncExpEvolutionReportComponent),
                data: { usesPeriod: false, spendingMeasureFilter: true }
            },
            {
                path: 'inc-exp-by-category',
                loadComponent: () => import('./inc-exp-by-category/inc-exp-by-category-report.component').then(m => m.IncExpByCategoryReportComponent),
                data: { usesPeriod: false, spendingMeasureFilter: true }
            },
            {
                path: 'inc-exp-by-tag',
                loadComponent: () => import('./inc-exp-by-tag/inc-exp-by-tag-report.component').then(m => m.IncExpByTagReportComponent),
                data: { usesPeriod: false }
            },
            {
                path: 'inc-exp-recurring',
                loadComponent: () => import('./inc-exp-recurring/inc-exp-recurring-report.component').then(m => m.IncExpRecurringReportComponent),
                // Mide siempre por compra: lo fijo es lo de cada ficha en el mes al que corresponde.
                data: { usesPeriod: false }
            },
            {
                path: 'inc-exp-calendar',
                loadComponent: () => import('./inc-exp-calendar/inc-exp-calendar-report.component').then(m => m.IncExpCalendarReportComponent),
                data: { usesPeriod: false, spendingMeasureFilter: true }
            },
            {
                // Ingresos (corrección 2026-09-04 sobre la Fase 13) — composición de un mes elegido
                // + evolución por categoría como complemento secundario.
                path: 'inc-income',
                loadComponent: () => import('./inc-income/inc-income-report.component').then(m => m.IncIncomeReportComponent),
                data: { usesPeriod: false }
            },
            {
                // Días de cobro — se separó de "Ingresos" a pedido del usuario, con las 3 formas de
                // comparación (tabla/timeline/calendario) que se probaron ahí.
                path: 'inc-pay-days',
                loadComponent: () => import('./inc-pay-days/inc-pay-days-report.component').then(m => m.IncPayDaysReportComponent),
                data: { usesPeriod: false }
            },
            {
                // Tarjetas (Fase 15) — reemplaza a la vieja pantalla única "cards" (dada de baja),
                // ver Flujo 4 del plan.
                path: 'cards-general',
                loadComponent: () => import('./cards-general-report/cards-general-report.component').then(m => m.CardsGeneralReportComponent),
                data: { usesPeriod: false }
            },
            {
                // Corrección 2026-09-05: el selector de tarjeta pasa a la barra de filtros de la
                // sección (cardFilter: 'required' — esta pantalla no admite "todas").
                path: 'cards-by-card',
                loadComponent: () => import('./cards-by-card-report/cards-by-card-report.component').then(m => m.CardsByCardReportComponent),
                data: { usesPeriod: false, cardFilter: 'required' }
            },
            {
                // Corrección 2026-09-05: selector de tarjeta (opcional, admite "todas") y el toggle
                // de incluir recurrentes pasan a la barra de filtros de la sección.
                path: 'cards-future-commitment',
                loadComponent: () => import('./cards-future-commitment-report/cards-future-commitment-report.component').then(m => m.CardsFutureCommitmentReportComponent),
                data: { usesPeriod: false, cardFilter: 'optional', showRecurringFilter: true }
            },
            {
                path: 'cards-promotions',
                loadComponent: () => import('./cards-promotions-report/cards-promotions-report.component').then(m => m.CardsPromotionsReportComponent),
                data: { usesPeriod: false }
            },
            {
                // Inversiones (Fase 20, Flujo 5) — foto de hoy + serie fija de 12 meses, no un rango
                // elegible (mismo criterio que Patrimonio/Tarjetas).
                path: 'investments-overview',
                loadComponent: () => import('./investments-overview/investments-overview.component').then(m => m.InvestmentsOverviewComponent),
                data: { usesPeriod: false }
            },
            {
                // Bolsa — General (revisión 2026-09-12, D-11/D-14): el filtro de tipo de activo y el
                // interruptor de posiciones cerradas pasan a la barra de filtros de la sección, mismo
                // criterio que Tarjetas/Fondos.
                path: 'stocks',
                loadComponent: () => import('./stocks-report/stocks-report.component').then(m => m.StocksReportComponent),
                data: { usesPeriod: false, showAssetTypeFilter: true, showIncludeClosedFilter: true }
            },
            {
                // Bolsa — Detalle (revisión 2026-09-12, D-15): el selector de ticker pasa a la barra
                // de filtros de la sección, mismo criterio que "Por tarjeta" (cardFilter: 'required').
                path: 'stocks-detail',
                loadComponent: () => import('./asset-detail-report/asset-detail-report.component').then(m => m.AssetDetailReportComponent),
                data: { usesPeriod: false, stockFilter: 'required' }
            },
            {
                path: 'cryptos-gral',
                loadComponent: () => import('./cryptos-gral-report/cryptos-gral-report.component').then(m => m.CryptosGralReportComponent),
                data: { usesPeriod: false }
            },
            {
                // Corrección 2026-09-10: el selector de crypto pasa a la barra de filtros de la
                // sección, mismo criterio que "Por tarjeta" (cardFilter: 'required').
                path: 'crypto',
                loadComponent: () => import('./crypto-report/crypto-report.component').then(m => m.CryptoReportComponent),
                data: { usesPeriod: false, cryptoFilter: 'required' }
            },
            // Addresses from before "carteras" became "fondos".
            { path: 'portfolio-general', redirectTo: 'fund-general', pathMatch: 'full' },
            { path: 'portfolio-detail', redirectTo: 'fund-detail', pathMatch: 'full' },
            {
                path: 'fund-general',
                loadComponent: () => import('./fund-general-report/fund-general-report.component').then(m => m.FundGeneralReportComponent),
                data: { usesPeriod: false, includeCashFilter: true }
            },
            {
                // Corrección 2026-09-10: el selector de fondo pasa a la barra de filtros de la
                // sección, mismo criterio que "Por tarjeta" (cardFilter: 'required').
                path: 'fund-detail',
                loadComponent: () => import('./fund-report/fund-report.component').then(m => m.FundReportComponent),
                data: { usesPeriod: false, fundFilter: 'required', includeCashFilter: true }
            },
            {
                // Próximos cobros de bonos (plan-amortizaciones-bonos, Fase 15) — foto de hoy hacia
                // adelante, no un rango elegible; los montos van en la moneda de cada bono, así que el
                // selector de moneda de la barra no le pega y se oculta (mismo criterio que Compartidos).
                path: 'bond-upcoming',
                loadComponent: () => import('./bond-upcoming-report/bond-upcoming-report.component').then(m => m.BondUpcomingReportComponent),
                data: { usesPeriod: false, hideCurrencyFilter: true }
            },
            {
                path: 'contributions-vs-performance',
                loadComponent: () => import('./contributions-vs-performance/contributions-vs-performance.component').then(m => m.ContributionsVsPerformanceComponent),
                data: { usesPeriod: false }
            },
            {
                // Viajes — General (Fase 22, Flujo 6) — foto de todos los viajes, no un rango
                // elegible (mismo criterio que Patrimonio/Tarjetas/Inversiones).
                path: 'trips-general',
                loadComponent: () => import('./trips-general-report/trips-general-report.component').then(m => m.TripsGeneralReportComponent),
                data: { usesPeriod: false }
            },
            {
                // El selector de viaje pasa a la barra de filtros de la sección, mismo criterio que
                // "Por tarjeta" (cardFilter: 'required').
                path: 'trip-detail',
                loadComponent: () => import('./trip-report/trip-report.component').then(m => m.TripReportComponent),
                data: { usesPeriod: false, tripFilter: 'required' }
            },
            {
                // Compartidos (Fase 22, Flujo 7) — sin moneda de referencia única por diseño (cada
                // saldo nace en su propia moneda), así que el selector de moneda de la barra se oculta.
                path: 'shared-events-general',
                loadComponent: () => import('./shared-events-general-report/shared-events-general-report.component').then(m => m.SharedEventsGeneralReportComponent),
                data: { usesPeriod: false, hideCurrencyFilter: true }
            },
            {
                path: 'shared-events-by-person',
                loadComponent: () => import('./shared-events-by-person-report/shared-events-by-person-report.component').then(m => m.SharedEventsByPersonReportComponent),
                data: { usesPeriod: false, hideCurrencyFilter: true, personFilter: 'required' }
            },
            {
                path: 'shared-events-by-event',
                loadComponent: () => import('./shared-event-detail-report/shared-event-detail-report.component').then(m => m.SharedEventDetailReportComponent),
                data: { usesPeriod: false, hideCurrencyFilter: true, eventFilter: 'required' }
            }
        ]
    }
];
