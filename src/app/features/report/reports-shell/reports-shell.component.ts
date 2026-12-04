import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, forkJoin, of, switchMap } from 'rxjs';
import * as XLSX from 'xlsx';
import { AssetService } from '../../asset/services/asset.service';
import { Asset } from '../../asset/models/asset.model';
import { AssetTypeService } from '../../assetType/services/asset-type.service';
import { AssetType } from '../../account/models/assetType.model';
import { CardService } from '../../card/services/card.service';
import { Card } from '../../card/models/card.model';
import { PortfolioService } from '../../portfolios/services/portfolio.service';
import { Portfolio } from '../../portfolios/models/portfolio.model';
import { TripService } from '../../trips/services/trip.service';
import { Trip } from '../../trips/models/trip.model';
import { PersonService } from '../../people/services/person.service';
import { Person } from '../../people/models/person.model';
import { SharedEventService } from '../../shared-events/services/shared-event.service';
import { SharedEventListItem } from '../../shared-events/models/shared-event.model';
import { ReportContextService, PeriodPreset, SpendingMeasure } from '../../../shared/services/report-context.service';
import { ReportFavoriteService } from '../services/report-favorite.service';
import { ReportFavorite } from '../models/report-favorite.model';
import { ToastService } from '../../../core/services/toast.service';

type CardFilterMode = 'none' | 'required' | 'optional';
type PortfolioFilterMode = 'none' | 'required';
type CryptoFilterMode = 'none' | 'required';
type StockFilterMode = 'none' | 'required';
type TripFilterMode = 'none' | 'required';
type PersonFilterMode = 'none' | 'required';
type EventFilterMode = 'none' | 'required';

interface NavLink {
    type: 'link';
    label: string;
    icon: string;
    route: string;
}

// Un nivel más de agrupación dentro de una categoría — hoy solo lo usa "Ingresos y Egresos"
// (corrección 2026-09-04: separar qué reportes son de ingresos, de egresos, o de ambos).
interface NavSubcategory {
    type: 'subcategory';
    label: string;
    icon: string;
    children: NavLink[];
}

interface NavCategory {
    type: 'category';
    label: string;
    icon: string;
    children: (NavLink | NavSubcategory)[];
}

type NavEntry = NavLink | NavCategory;

// Fase 25 (sección 7 del plan, "Favoritos"): un favorito resuelto contra el árbol de navEntries
// para poder mostrarlo en la fila fija de arriba del sidebar, con su label/ícono y la ruta+query
// exactos que se guardaron (una vista de "Por persona: Ana" concreta, no el reporte genérico).
interface FavoriteNavLink {
    favorite: ReportFavorite;
    label: string;
    icon: string;
    path: string;
    queryParams: Record<string, string>;
}

@Component({
    selector: 'app-reports-shell',
    standalone: true,
    imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
    templateUrl: './reports-shell.component.html',
    styleUrl: './reports-shell.component.scss'
})
export class ReportsShellComponent implements OnInit {
    sidebarOpen = false;

    // categoría con subitems abierta en el sidebar (null = todas cerradas); "Patrimonio" arranca
    // abierta por ser la primera y la de uso más frecuente (Flujo 2 del plan).
    expandedCategory: string | null = 'Patrimonio';

    // subcategoría abierta dentro de la categoría expandida (ej. "Ingresos" o "Egresos" dentro de
    // "Ingresos y Egresos") — mismo criterio de a una por vez que expandedCategory.
    expandedSubcategory: string | null = null;

    private readonly assetService = inject(AssetService);
    private readonly assetTypeService = inject(AssetTypeService);
    private readonly cardService = inject(CardService);
    private readonly portfolioService = inject(PortfolioService);
    private readonly tripService = inject(TripService);
    private readonly personService = inject(PersonService);
    private readonly sharedEventService = inject(SharedEventService);
    private readonly reportFavoriteService = inject(ReportFavoriteService);
    private readonly toastService = inject(ToastService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    protected readonly reportContext = inject(ReportContextService);

    readonly referenceAssets = signal<Asset[]>([]);
    readonly cards = signal<Card[]>([]);
    readonly portfolios = signal<Portfolio[]>([]);
    readonly cryptos = signal<Asset[]>([]);
    // Revisión de Bolsa (2026-09-12): tipos del entorno BOLSA (filtro de Bolsa — General, D-11) y
    // los activos de esos tipos asignados al usuario (selector obligatorio de Bolsa — Detalle,
    // D-15) — mismo mecanismo que `cryptos`, sumando los seis tipos en vez de un único nombre.
    readonly stockAssetTypes = signal<AssetType[]>([]);
    readonly stocks = signal<Asset[]>([]);

    // Fase 22 (Viajes y Compartidos, Flujo 6/7): mismo mecanismo que cards/portfolios/cryptos —
    // listas para los selectores de la barra de filtros.
    readonly trips = signal<Trip[]>([]);
    readonly people = signal<Person[]>([]);
    readonly sharedEvents = signal<SharedEventListItem[]>([]);

    // Algunas pantallas (ej. Patrimonio) son una foto de hoy + una serie fija, no un rango elegible
    // — el propio hijo declara `data: { usesPeriod: false }` en report.routes.ts y el filtro se oculta.
    readonly usesPeriod = signal(true);

    // Corrección 2026-09-05: selector de tarjeta y toggle de recurrentes, antes sueltos dentro de
    // cada pantalla de Tarjetas — mismo criterio que usesPeriod, el hijo declara qué necesita en
    // report.routes.ts y esta barra se encarga de mostrarlo y de mantenerlo en la URL.
    readonly cardFilterMode = signal<CardFilterMode>('none');
    readonly showRecurringFilter = signal(false);

    // Fase 8 del plan de Ingresos y Egresos por fecha de compra: el interruptor de con qué medida cuenta el gasto (compra o lo que salió de las
    // cuentas) — mismo criterio que showRecurringFilter: el hijo lo declara en report.routes.ts (`spendingMeasureFilter`).
    readonly showSpendingMeasureFilter = signal(false);

    // Corrección 2026-09-10: mismo criterio para Carteras — Detalle y Cryptos — Detalle, cuyos
    // selectores (Cartera / Crypto) vivían sueltos en el cuerpo de cada pantalla, fuera de la barra.
    readonly portfolioFilterMode = signal<PortfolioFilterMode>('none');
    readonly cryptoFilterMode = signal<CryptoFilterMode>('none');

    // Corrección 2026-09-10: switch de Carteras — General/Detalle para incluir o no el efectivo en
    // cuentas — mismo criterio que showRecurringFilter, vivía suelto en el cuerpo de cada pantalla.
    readonly showIncludeCashFilter = signal(false);

    // Revisión de Bolsa (2026-09-12): filtro de tipo de activo y toggle de posiciones cerradas
    // (Bolsa — General, D-11/D-14), selector de ticker (Bolsa — Detalle, D-15) — mismo criterio que
    // el resto: el hijo declara qué necesita en report.routes.ts.
    readonly showStockTypeFilter = signal(false);
    readonly showIncludeClosedFilter = signal(false);
    readonly stockFilterMode = signal<StockFilterMode>('none');

    // Fase 22: selector de viaje (Viajes — Detalle), de persona (Compartidos — Por persona) y de
    // evento (Compartidos — Por evento) — mismo criterio que portfolioFilterMode/cryptoFilterMode.
    readonly tripFilterMode = signal<TripFilterMode>('none');
    readonly personFilterMode = signal<PersonFilterMode>('none');
    readonly eventFilterMode = signal<EventFilterMode>('none');

    // Compartidos no tiene una sola moneda de referencia por diseño (cada saldo nace en su propia
    // moneda, mismo criterio que "Saldo compartido" en Inicio) — el selector de moneda de la barra
    // no le pega a ninguna de sus tres pantallas, así que se oculta en vez de mostrarlo sin efecto.
    readonly hideCurrencyFilter = signal(false);

    // Fase 25 (sección 7 del plan, "Favoritos"): reportKey es la ruta actual relativa a /report/ +
    // query params (ej. "shared-events-by-person?personId=3") — mismo criterio que "enlaces que se
    // pueden guardar". `favorites` se carga una vez al entrar a la sección; currentReportKey se
    // actualiza en cada navegación.
    readonly favorites = signal<ReportFavorite[]>([]);
    readonly currentReportKey = signal('');
    readonly currentFavorite = computed(() =>
        this.favorites().find(f => f.reportKey === this.currentReportKey()));

    readonly favoriteLinks = computed<FavoriteNavLink[]>(() => {
        const flat = this.flatNavEntries();
        return [...this.favorites()]
            .sort((a, b) => a.order - b.order)
            .map(favorite => {
                const [path, query] = favorite.reportKey.split('?');
                const entry = flat.get(path);
                const queryParams: Record<string, string> = {};
                if (query) new URLSearchParams(query).forEach((v, k) => queryParams[k] = v);
                return {
                    favorite,
                    label: entry?.label ?? favorite.reportKey,
                    icon: entry?.icon ?? 'bi-star',
                    path: `/report/${path}`,
                    queryParams
                };
            });
    });

    readonly periodOptions: { value: PeriodPreset; label: string }[] = [
        { value: 'this-month', label: 'Este mes' },
        { value: 'last-month', label: 'Mes pasado' },
        { value: 'last-12-months', label: 'Últimos 12 meses' },
        { value: 'this-year', label: 'Este año' },
        { value: 'last-year', label: 'Año pasado' },
        { value: 'all', label: 'Todo' },
        { value: 'custom', label: 'Rango' },
    ];

    readonly navEntries: NavEntry[] = [
        // Fase 17: pantalla de entrada de la sección (Flujo 1 del plan) — primera entrada, suelta,
        // como Panorama no tiene sub-reportes.
        { type: 'link', label: 'Panorama', icon: 'bi-speedometer2', route: '/report/panorama' },
        {
            type: 'category', label: 'Patrimonio', icon: 'bi-piggy-bank',
            children: [
                { type: 'link', label: 'General', icon: 'bi-grid-1x2', route: '/report/networth-general' },
                { type: 'link', label: 'Por cuenta', icon: 'bi-bank', route: '/report/networth-by-account' },
                { type: 'link', label: 'Por activo', icon: 'bi-currency-exchange', route: '/report/networth-by-asset' }
            ]
        },
        {
            // Corrección 2026-09-04: "muchos reportes son de egresos y no se entiende que son
            // egresos" — los que involucran ambos (resumen, evolución) quedan sueltos acá; los que
            // son de un solo lado bajan un nivel más, agrupados por Ingresos / Egresos.
            type: 'category', label: 'Ingresos y Egresos', icon: 'bi-graph-up-arrow',
            children: [
                { type: 'link', label: 'Resumen del mes', icon: 'bi-bar-chart-steps', route: '/report/inc-exp-summary' },
                { type: 'link', label: 'Evolución y tendencia', icon: 'bi-graph-up', route: '/report/inc-exp-evolution' },
                {
                    type: 'subcategory', label: 'Ingresos', icon: 'bi-cash-coin',
                    children: [
                        { type: 'link', label: 'Composición y evolución', icon: 'bi-pie-chart', route: '/report/inc-income' },
                        { type: 'link', label: 'Días de cobro', icon: 'bi-calendar-check', route: '/report/inc-pay-days' }
                    ]
                },
                {
                    type: 'subcategory', label: 'Egresos', icon: 'bi-cash-stack',
                    children: [
                        { type: 'link', label: 'Por categoría', icon: 'bi-tags', route: '/report/inc-exp-by-category' },
                        { type: 'link', label: 'Por etiqueta', icon: 'bi-bookmark', route: '/report/inc-exp-by-tag' },
                        { type: 'link', label: 'Calendario de gastos', icon: 'bi-calendar3', route: '/report/inc-exp-calendar' },
                        { type: 'link', label: 'Fijos y suscripciones', icon: 'bi-arrow-repeat', route: '/report/inc-exp-recurring' }
                    ]
                }
            ]
        },
        {
            type: 'category', label: 'Tarjetas', icon: 'bi-credit-card',
            children: [
                { type: 'link', label: 'General', icon: 'bi-grid-1x2', route: '/report/cards-general' },
                { type: 'link', label: 'Por tarjeta', icon: 'bi-credit-card-2-front', route: '/report/cards-by-card' },
                { type: 'link', label: 'Compromiso futuro', icon: 'bi-calendar-range', route: '/report/cards-future-commitment' },
                { type: 'link', label: 'Promociones y reintegros', icon: 'bi-gift', route: '/report/cards-promotions' }
            ]
        },
        {
            // Fase 20: las cinco pantallas del Flujo 5 pasan a vivir bajo una sola categoría
            // "Inversiones" (antes tres entradas sueltas — Inv. Bolsa, Cryptos General, Crypto
            // Individual — más la categoría aparte "Carteras"), siguiendo el mindmap de la sección 4.
            type: 'category', label: 'Inversiones', icon: 'bi-graph-up',
            children: [
                { type: 'link', label: 'Panorama', icon: 'bi-pie-chart', route: '/report/investments-overview' },
                {
                    type: 'subcategory', label: 'Carteras', icon: 'bi-briefcase',
                    children: [
                        { type: 'link', label: 'General', icon: 'bi-grid-1x2', route: '/report/portfolio-general' },
                        { type: 'link', label: 'Detalle', icon: 'bi-list-ul', route: '/report/portfolio-detail' }
                    ]
                },
                {
                    // Revisión de Bolsa (2026-09-12): pasa de link suelto a subcategoría con General
                    // y Detalle, como Carteras y Cryptos (D-15).
                    type: 'subcategory', label: 'Bolsa', icon: 'bi-bar-chart-line',
                    children: [
                        { type: 'link', label: 'General', icon: 'bi-grid-1x2', route: '/report/stocks' },
                        { type: 'link', label: 'Detalle', icon: 'bi-graph-up', route: '/report/stocks-detail' }
                    ]
                },
                {
                    type: 'subcategory', label: 'Cryptos', icon: 'bi-currency-bitcoin',
                    children: [
                        { type: 'link', label: 'General', icon: 'bi-grid-1x2', route: '/report/cryptos-gral' },
                        { type: 'link', label: 'Detalle', icon: 'bi-coin', route: '/report/crypto' }
                    ]
                },
                { type: 'link', label: 'Aportes vs rendimiento', icon: 'bi-bar-chart-steps', route: '/report/contributions-vs-performance' },
                { type: 'link', label: 'Próximos cobros de bonos', icon: 'bi-calendar2-check', route: '/report/bond-upcoming' }
            ]
        },
        {
            type: 'category', label: 'Viajes', icon: 'bi-airplane',
            children: [
                { type: 'link', label: 'General', icon: 'bi-grid-1x2', route: '/report/trips-general' },
                { type: 'link', label: 'Detalle',  icon: 'bi-list-ul', route: '/report/trip-detail' }
            ]
        },
        {
            // Fase 22, Flujo 7: pantallas nuevas — hasta ahora "Compartidos" solo existía como
            // feature de gestión (`/shared-events`), sin nada dentro de Reportes.
            type: 'category', label: 'Compartidos', icon: 'bi-people',
            children: [
                { type: 'link', label: 'General', icon: 'bi-grid-1x2', route: '/report/shared-events-general' },
                { type: 'link', label: 'Por persona', icon: 'bi-person', route: '/report/shared-events-by-person' },
                { type: 'link', label: 'Por evento', icon: 'bi-calendar-event', route: '/report/shared-events-by-event' }
            ]
        }
    ];

    ngOnInit(): void {
        this.reportFavoriteService.getAll().subscribe(favorites => this.favorites.set(favorites));

        this.assetService.getReferenceAssets().subscribe(assets => {
            this.referenceAssets.set(assets);
            if (this.reportContext.currencyAssetId() == null) {
                const main = assets.find(a => a.isMainReference) ?? assets[0];
                if (main) this.reportContext.setCurrency(main.id);
            }
        });

        this.cardService.getAllCards().subscribe(cards => {
            this.cards.set(cards);
            this.ensureCardSelected();
        });

        this.portfolioService.getAllPortfolios().subscribe(portfolios => {
            this.portfolios.set(portfolios);
            this.ensurePortfolioSelected();
        });

        this.assetService.getAssetsByTypeName('Criptomoneda').subscribe(cryptos => {
            this.cryptos.set(cryptos);
            this.ensureCryptoSelected();
        });

        // Revisión de Bolsa (2026-09-12): Bolsa no es un solo tipo de activo como cripto (D-10), así
        // que primero se traen los tipos del entorno y recién después, encadenado, los activos
        // asignados de cada uno — mismo mecanismo que `cryptos`, sumando las seis listas en una sola.
        this.assetTypeService.getAssetTypes('BOLSA').pipe(
            switchMap((types: AssetType[]) => {
                this.stockAssetTypes.set(types);
                return types.length > 0
                    ? forkJoin(types.map(t => this.assetService.getAssetsByTypeName(t.name)))
                    : of([] as Asset[][]);
            })
        ).subscribe(lists => {
            this.stocks.set(lists.flat());
            this.ensureStockSelected();
        });

        this.tripService.getAllTrips().subscribe(trips => {
            this.trips.set(trips);
            this.ensureTripSelected();
        });

        this.personService.getAllPeople().subscribe(people => {
            this.people.set(people);
            this.ensurePersonSelected();
        });

        // includeClosed=true: "Por evento" tiene que poder elegir eventos ya cerrados (Flujo 7,
        // "cómo cerró este evento"), no solo los pendientes.
        this.sharedEventService.getAll(true).subscribe(events => {
            this.sharedEvents.set(events);
            this.ensureEventSelected();
        });

        this.updateRouteFlags();
        this.router.events
            .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
            .subscribe(() => {
                this.updateRouteFlags();
                this.ensureCardSelected();
                this.ensurePortfolioSelected();
                this.ensureCryptoSelected();
                this.ensureStockSelected();
                this.ensureTripSelected();
                this.ensurePersonSelected();
                this.ensureEventSelected();
            });
    }

    private updateRouteFlags(): void {
        // reportKey = todo lo que sigue a "/report/" (ruta del hijo + query string), mismo criterio
        // documentado en report-favorite.model.ts.
        this.currentReportKey.set(this.router.url.replace(/^\/report\//, ''));

        const data = this.route.snapshot.firstChild?.data;
        this.usesPeriod.set(data?.['usesPeriod'] ?? true);
        this.cardFilterMode.set(data?.['cardFilter'] ?? 'none');
        this.showRecurringFilter.set(data?.['showRecurringFilter'] ?? false);
        this.showSpendingMeasureFilter.set(data?.['spendingMeasureFilter'] ?? false);
        this.portfolioFilterMode.set(data?.['portfolioFilter'] ?? 'none');
        this.cryptoFilterMode.set(data?.['cryptoFilter'] ?? 'none');
        this.showIncludeCashFilter.set(data?.['includeCashFilter'] ?? false);
        this.showStockTypeFilter.set(data?.['showAssetTypeFilter'] ?? false);
        this.showIncludeClosedFilter.set(data?.['showIncludeClosedFilter'] ?? false);
        this.stockFilterMode.set(data?.['stockFilter'] ?? 'none');
        this.tripFilterMode.set(data?.['tripFilter'] ?? 'none');
        this.personFilterMode.set(data?.['personFilter'] ?? 'none');
        this.eventFilterMode.set(data?.['eventFilter'] ?? 'none');
        this.hideCurrencyFilter.set(data?.['hideCurrencyFilter'] ?? false);
    }

    // Si la pantalla activa exige una tarjeta (cardFilter: 'required') y todavía no hay ninguna
    // elegida —o la de la URL ya no existe—, se cae a la primera. "optional" (Compromiso futuro)
    // no fuerza nada: sin selección ahí significa "todas".
    private ensureCardSelected(): void {
        if (this.cardFilterMode() !== 'required' || this.cards().length === 0) return;
        const current = this.reportContext.selectedCardId();
        const stillExists = current != null && this.cards().some(c => c.id === current);
        if (!stillExists) this.reportContext.setCardId(this.cards()[0].id);
    }

    // Mismo criterio que ensureCardSelected, para Carteras — Detalle.
    private ensurePortfolioSelected(): void {
        if (this.portfolioFilterMode() !== 'required' || this.portfolios().length === 0) return;
        const current = this.reportContext.selectedPortfolioId();
        const stillExists = current != null && this.portfolios().some(p => p.id === current);
        if (!stillExists) this.reportContext.setPortfolioId(this.portfolios()[0].id);
    }

    // Mismo criterio que ensureCardSelected, para Cryptos — Detalle.
    private ensureCryptoSelected(): void {
        if (this.cryptoFilterMode() !== 'required' || this.cryptos().length === 0) return;
        const current = this.reportContext.selectedCryptoAssetId();
        const stillExists = current != null && this.cryptos().some(c => c.id === current);
        if (!stillExists) this.reportContext.setCryptoAssetId(this.cryptos()[0].id);
    }

    // Mismo criterio que ensureCardSelected, para Bolsa — Detalle (revisión 2026-09-12, D-15).
    private ensureStockSelected(): void {
        if (this.stockFilterMode() !== 'required' || this.stocks().length === 0) return;
        const current = this.reportContext.selectedStockAssetId();
        const stillExists = current != null && this.stocks().some(s => s.id === current);
        if (!stillExists) this.reportContext.setStockAssetId(this.stocks()[0].id);
    }

    // Mismo criterio que ensureCardSelected, para Viajes — Detalle (Fase 22).
    private ensureTripSelected(): void {
        if (this.tripFilterMode() !== 'required' || this.trips().length === 0) return;
        const current = this.reportContext.selectedTripId();
        const stillExists = current != null && this.trips().some(t => t.id === current);
        if (!stillExists) this.reportContext.setTripId(this.trips()[0].id);
    }

    // Mismo criterio que ensureCardSelected, para Compartidos — Por persona (Fase 22).
    private ensurePersonSelected(): void {
        if (this.personFilterMode() !== 'required' || this.people().length === 0) return;
        const current = this.reportContext.selectedPersonId();
        const stillExists = current != null && this.people().some(p => p.id === current);
        if (!stillExists) this.reportContext.setPersonId(this.people()[0].id);
    }

    // Mismo criterio que ensureCardSelected, para Compartidos — Por evento (Fase 22).
    private ensureEventSelected(): void {
        if (this.eventFilterMode() !== 'required' || this.sharedEvents().length === 0) return;
        const current = this.reportContext.selectedEventId();
        const stillExists = current != null && this.sharedEvents().some(e => e.id === current);
        if (!stillExists) this.reportContext.setEventId(this.sharedEvents()[0].id);
    }

    onPeriodChange(preset: PeriodPreset): void {
        if (preset === 'custom') {
            const current = this.reportContext.period();
            this.reportContext.setPeriod('custom', { from: current.from ?? '', to: current.to ?? '' });
        } else {
            this.reportContext.setPeriod(preset);
        }
    }

    onCustomFromChange(event: Event): void {
        const from = (event.target as HTMLInputElement).value;
        const to = this.reportContext.period().to ?? '';
        this.reportContext.setPeriod('custom', { from, to });
    }

    onCustomToChange(event: Event): void {
        const to = (event.target as HTMLInputElement).value;
        const from = this.reportContext.period().from ?? '';
        this.reportContext.setPeriod('custom', { from, to });
    }

    onCurrencyChange(assetId: number): void {
        this.reportContext.setCurrency(assetId);
    }

    onCardFilterChange(cardId: number): void {
        this.reportContext.setCardId(cardId);
    }

    onPortfolioFilterChange(portfolioId: number): void {
        this.reportContext.setPortfolioId(portfolioId);
    }

    onCryptoFilterChange(cryptoAssetId: number): void {
        this.reportContext.setCryptoAssetId(cryptoAssetId);
    }

    onStockTypeFilterChange(stockTypeId: number): void {
        this.reportContext.setStockTypeId(stockTypeId);
    }

    onStockFilterChange(stockAssetId: number): void {
        this.reportContext.setStockAssetId(stockAssetId);
    }

    onTripFilterChange(tripId: number): void {
        this.reportContext.setTripId(tripId);
    }

    onPersonFilterChange(personId: number): void {
        this.reportContext.setPersonId(personId);
    }

    onEventFilterChange(eventId: number): void {
        this.reportContext.setEventId(eventId);
    }

    onIncludeClosedChange(value: boolean): void {
        this.reportContext.setIncludeClosedPositions(value);
    }

    onIncludeRecurringChange(value: boolean): void {
        this.reportContext.setIncludeRecurring(value);
    }

    onSpendingMeasureChange(measure: SpendingMeasure): void {
        this.reportContext.setSpendingMeasure(measure);
    }

    onIncludeCashChange(value: boolean): void {
        this.reportContext.setIncludeCash(value);
    }

    toggleSidebar(): void {
        this.sidebarOpen = !this.sidebarOpen;
    }

    toggleCategory(label: string): void {
        this.expandedCategory = this.expandedCategory === label ? null : label;
        this.expandedSubcategory = null;
    }

    toggleSubcategory(label: string): void {
        this.expandedSubcategory = this.expandedSubcategory === label ? null : label;
    }

    isCategory(entry: NavEntry): entry is NavCategory {
        return entry.type === 'category';
    }

    isSubcategory(child: NavLink | NavSubcategory): child is NavSubcategory {
        return child.type === 'subcategory';
    }

    // Memoizado: navEntries es estático, no hace falta recalcularlo en cada acceso a favoriteLinks.
    private _flatNavEntries: Map<string, { label: string; icon: string }> | null = null;
    private flatNavEntries(): Map<string, { label: string; icon: string }> {
        if (this._flatNavEntries) return this._flatNavEntries;

        const flat = new Map<string, { label: string; icon: string }>();
        const addLink = (link: NavLink) => flat.set(link.route.replace(/^\/report\//, ''), { label: link.label, icon: link.icon });
        for (const entry of this.navEntries) {
            if (!this.isCategory(entry)) { addLink(entry); continue; }
            for (const child of entry.children) {
                if (this.isSubcategory(child)) child.children.forEach(addLink);
                else addLink(child);
            }
        }
        this._flatNavEntries = flat;
        return flat;
    }

    toggleFavorite(): void {
        const existing = this.currentFavorite();
        if (existing) {
            this.reportFavoriteService.delete(existing.id).subscribe(() => {
                this.favorites.update(list => list.filter(f => f.id !== existing.id));
            });
            return;
        }

        const reportKey = this.currentReportKey();
        this.reportFavoriteService.create(reportKey).subscribe(created => {
            this.favorites.update(list => [...list, created]);
        });
    }

    // Exportación a Excel (sección 7 del plan): sin backend (ver decisión de la Fase 24) — arma un
    // .xlsx en el navegador a partir de las tablas visibles del reporte actual. Cada reporte muy
    // distinto entre sí ya expone su detalle como una o más <table>, así que no hace falta que cada
    // pantalla declare qué exportar.
    exportToExcel(): void {
        const tables = document.querySelectorAll<HTMLTableElement>('.reports-content table');
        if (tables.length === 0) {
            this.toastService.error('Este reporte no tiene tablas para exportar');
            return;
        }

        const workbook = XLSX.utils.book_new();
        tables.forEach((table, i) => {
            const sheetName = this.nearestCardHeader(table) ?? `Tabla ${i + 1}`;
            const sheet = XLSX.utils.table_to_sheet(table);
            XLSX.utils.book_append_sheet(workbook, sheet, sheetName.substring(0, 31));
        });

        const label = this.currentReportKey().split('?')[0] || 'reporte';
        XLSX.writeFile(workbook, `${label}.xlsx`);
    }

    private nearestCardHeader(table: HTMLTableElement): string | null {
        const card = table.closest('.card');
        const header = card?.querySelector('.card-header');
        return header?.textContent?.trim().replace(/\s+/g, ' ') ?? null;
    }

    print(): void {
        window.print();
    }
}
