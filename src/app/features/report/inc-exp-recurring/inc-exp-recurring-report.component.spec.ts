import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';

import { IncExpRecurringReportComponent } from './inc-exp-recurring-report.component';
import { RecurringInventoryItem, RecurringReport } from '../models/recurring-report.model';

// plan-gastos-recurrentes.md, Fase 17 — la pantalla "Fijos y suscripciones".
describe('IncExpRecurringReportComponent', () => {
  let fixture: ComponentFixture<IncExpRecurringReportComponent>;
  let component: IncExpRecurringReportComponent;
  let http: HttpTestingController;

  const settle = () => new Promise(resolve => setTimeout(resolve));
  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent!.replace(/\s+/g, ' ');

  const item = (overrides: Partial<RecurringInventoryItem> = {}): RecurringInventoryItem => ({
    recurringExpenseId: 1, name: 'Internet', category: 'Servicios', source: 'CARD', paidWith: 'Visa', frequency: 'MONTHLY', assetSymbol: 'ARS',
    isActive: true, startMonth: '2025-01-01T00:00:00', endMonth: null, firstCostNative: 28_000, currentCostNative: 48_000, currentCost: 48_000,
    changePct: 71.4, change12MonthsPct: 20, rises: 9, drops: 0, paidMonths: 22, lifetimePaidNative: 800_000, lifetimePaid: 800_000, lastYearPaid: 450_000,
    ...overrides
  });

  const report = (overrides: Partial<RecurringReport> = {}): RecurringReport => ({
    assetSymbol: 'ARS',
    currentMonth: '2026-12-01T00:00:00',
    summary: {
      activeCount: 2, monthlyCost: 68_000, annualProjection: 816_000, byCurrency: [{ assetSymbol: 'ARS', monthlyCost: 48_000 }, { assetSymbol: 'USD', monthlyCost: 10 }],
      basket: { yearAgoMonth: '2025-12-01T00:00:00', yearAgoCost: 50_000, droppedYearAgoCost: 10_000, sameBasketToday: 48_000, addedToday: 20_000 }
    },
    months: [
      { month: '2026-11-01T00:00:00', total: 400_000, fixed: 100_000, variable: 300_000, estimated: 0, byExpense: [{ recurringExpenseId: 1, amount: 100_000 }] },
      { month: '2026-12-01T00:00:00', total: 150_000, fixed: 50_000, variable: 100_000, estimated: 50_000, byExpense: [{ recurringExpenseId: 1, amount: 50_000 }] }
    ],
    inventory: [item(), item({ recurringExpenseId: 2, name: 'ChatGPT', assetSymbol: 'USD', isActive: false, endMonth: '2026-04-01T00:00:00', currentCost: null })],
    signals: {
      recentRises: [{ recurringExpenseId: 1, name: 'Internet', month: '2026-11-01T00:00:00', assetSymbol: 'ARS', previousNative: 43_000, amountNative: 48_000, pct: 11.6, alerts: true }],
      mostExpensive: [{ recurringExpenseId: 1, amount: 450_000 }],
      cancelled: [],
      pending: [{ recurringExpenseId: 1, name: 'Internet', month: '2026-11-01T00:00:00', status: 'PENDING' }]
    },
    ...overrides
  });

  beforeEach(async () => {
    (window as any).bootstrap = { Offcanvas: { getOrCreateInstance: () => ({ show: () => {}, hide: () => {} }) } };
    TestBed.configureTestingModule({
      imports: [IncExpRecurringReportComponent, HttpClientTestingModule],
      providers: [provideRouter([{ path: '**', children: [] }])]
    });
    http = TestBed.inject(HttpTestingController);
    await TestBed.inject(Router).navigateByUrl('/report/inc-exp-recurring?currency=1');
    fixture = TestBed.createComponent(IncExpRecurringReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => http.match(() => true));

  async function show(data: RecurringReport): Promise<void> {
    http.expectOne(r => /Recurring\/1\?months=24/.test(r.urlWithParams)).flush(data);
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
  }

  it('shows what it costs today and against a year ago, with each block', async () => {
    await show(report());

    expect(el().querySelector('[data-testid="monthly-cost"]')!.textContent).toContain('68.000');
    // 48.000 today for what cost 40.000 (50.000 minus the 10.000 dropped) a year ago.
    expect(component.priceChange).toBe(20);
    expect(text()).toContain('Los precios: +20 %');
    expect(text()).toContain('US$ 10,00 en USD');
    expect(el().querySelectorAll('[data-testid="inventory"] tbody tr').length).toBe(2);
    expect(text()).toContain('baja abr 26');
    expect(el().querySelector('[data-testid="recent-rises"]')!.textContent).toContain('avisa');
    expect(el().querySelector('[data-testid="pending"]')!.textContent).toContain('No vino y no se sabe por qué');
    expect(text()).toContain('No diste de baja nada en el último año');
  });

  it('draws fixed and variable as shares of each month', async () => {
    await show(report());

    const series = (component.fixedVariableOptions as any).series;
    expect(series[0].data).toEqual([25, 33.3]);
    expect(series[1].data).toEqual([75, 66.7]);
  });

  it('explains when there is nothing yet', async () => {
    await show(report({ inventory: [], months: [] }));

    expect(el().querySelector('[data-testid="recurring-empty"]')).not.toBeNull();
  });

  it('opens the detail of an expense from the actions column', async () => {
    await show(report());

    (el().querySelector('[data-testid="inventory"] button[title="Ver detalle"]') as HTMLButtonElement).click();
    http.expectOne(r => r.url.endsWith('/api/IncomeExpenseReport/Recurring/1/1')).flush({
      assetSymbol: 'ARS', item: item(),
      months: [
        { month: '2026-11-01T00:00:00', state: 'Paid', exceptionStatus: null, payments: 1, converted: false, amountNative: 48_000, amount: 48_000, mark: 'Rise', pct: 11.6 },
        { month: '2026-10-01T00:00:00', state: 'Paid', exceptionStatus: null, payments: 1, converted: false, amountNative: 43_000, amount: 43_000, mark: null, pct: null }
      ]
    });
    fixture.detectChanges();

    expect(el().querySelector('[data-testid="detail-months"]')!.textContent).toContain('suba +11.6 %');
  });

  it('shows the fixed part of a month when its bar is clicked', async () => {
    await show(report());

    component.onFixedVariableClick({ dataIndex: 0, seriesName: 'Fijo' });
    const request = http.expectOne(r => /SpendingRows\/1\?from=2026-11-01&to=2026-12-01/.test(r.urlWithParams));
    request.flush([
      { date: '2026-11-01T00:00:00', kind: 'CardRecurring', sourceId: 1, recurringExpenseId: 1, isEstimate: false, categoryId: 3, categoryName: 'Servicios', parentName: null,
        detail: 'Internet', amount: 100_000, installmentNumber: null, installments: null, purchaseOwnTotal: null, purchaseDate: null, nativeAssetId: 1,
        nativeAssetSymbol: '$', nativeAmount: 100_000, nativeGrossTotal: null, nativeOthersShare: null, nativeDiscounts: null, accountId: null, accountName: null,
        cardId: 10, cardName: 'Visa' },
      { date: '2026-11-04T00:00:00', kind: 'Direct', sourceId: 9, recurringExpenseId: null, isEstimate: false, categoryId: 4, categoryName: 'Super', parentName: null,
        detail: 'Coto', amount: 300_000, installmentNumber: null, installments: null, purchaseOwnTotal: null, purchaseDate: null, nativeAssetId: 1,
        nativeAssetSymbol: '$', nativeAmount: 300_000, nativeGrossTotal: null, nativeOthersShare: null, nativeDiscounts: null, accountId: 2, accountName: 'Banco',
        cardId: null, cardName: null }
    ]);

    expect(component.drawerRows.map(r => r.detail)).toEqual(['Internet']);
  });
});
