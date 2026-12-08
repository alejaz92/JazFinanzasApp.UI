import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment.development';
import { SpendingMeasure } from '../../../shared/services/report-context.service';
import { RecurringReport, RecurringReportDetail } from '../models/recurring-report.model';
import { IncExpWaterfall, IncExpEvolutionPoint, SpendingByCategory, TagSpending, SpendingCalendar, SpendingRow, CardReconciliation, IncomeCategorySeries, IncomeComposition, IncomeCategoryDay } from '../models/income-expense.model';

@Injectable({
    providedIn: 'root'
})
export class IncomeExpenseService {

    constructor(private http: HttpClient) { }

    // Los cuatro reportes de gasto que tienen interruptor mandan SIEMPRE `measure` (plan-ingresos-egresos-por-fecha-de-compra.md, Fase 8): el
    // backend, sin el parámetro, responde con lo que salió de las cuentas, así que omitirlo daría una medida distinta a la que muestra la pantalla.
    // Por etiqueta no lo lleva: mide siempre por compra.
    getWaterfall(assetId: number, month: string, measure: SpendingMeasure, excludeCovered = false): Observable<IncExpWaterfall> {
        const covered = excludeCovered ? '&excludeCovered=true' : '';
        return this.http.get<IncExpWaterfall>(`${environment.apiBaseURL}/api/IncomeExpenseReport/Waterfall/${assetId}?month=${month}&measure=${measure}${covered}`);
    }

    getEvolution(assetId: number, months: number, measure: SpendingMeasure): Observable<IncExpEvolutionPoint[]> {
        return this.http.get<IncExpEvolutionPoint[]>(`${environment.apiBaseURL}/api/IncomeExpenseReport/Evolution/${assetId}?months=${months}&measure=${measure}`);
    }

    getByCategory(assetId: number, month: string, measure: SpendingMeasure): Observable<SpendingByCategory> {
        return this.http.get<SpendingByCategory>(`${environment.apiBaseURL}/api/IncomeExpenseReport/ByCategory/${assetId}?month=${month}&measure=${measure}`);
    }

    getByTag(assetId: number, months: number): Observable<TagSpending[]> {
        return this.http.get<TagSpending[]>(`${environment.apiBaseURL}/api/IncomeExpenseReport/ByTag/${assetId}?months=${months}`);
    }

    getCalendar(assetId: number, year: number, measure: SpendingMeasure): Observable<SpendingCalendar> {
        return this.http.get<SpendingCalendar>(`${environment.apiBaseURL}/api/IncomeExpenseReport/Calendar/${assetId}?year=${year}&measure=${measure}`);
    }

    // El detalle de lo que compone el gasto por compra (Fase 9): las filas de [from, to) (`to` es exclusivo, yyyy-MM-dd), las más recientes primero, de una
    // categoría o de una etiqueta si se piden. Solo tiene sentido con la medida de compra: con la de cuentas el detalle sigue siendo la lista de movimientos.
    getSpendingRows(assetId: number, from: string, to: string, filters?: { categoryId?: number; tagId?: number }): Observable<SpendingRow[]> {
        let url = `${environment.apiBaseURL}/api/IncomeExpenseReport/SpendingRows/${assetId}?from=${from}&to=${to}`;
        if (filters?.categoryId != null) url += `&categoryId=${filters.categoryId}`;
        if (filters?.tagId != null) url += `&tagId=${filters.tagId}`;
        return this.http.get<SpendingRow[]>(url);
    }

    // Fijos y suscripciones (plan-gastos-recurrentes.md, D13): los cinco bloques, con la serie de los últimos `months` meses, y el detalle de una ficha.
    getRecurring(assetId: number, months: number): Observable<RecurringReport> {
        return this.http.get<RecurringReport>(`${environment.apiBaseURL}/api/IncomeExpenseReport/Recurring/${assetId}?months=${months}`);
    }

    getRecurringDetail(assetId: number, recurringExpenseId: number): Observable<RecurringReportDetail> {
        return this.http.get<RecurringReportDetail>(`${environment.apiBaseURL}/api/IncomeExpenseReport/Recurring/${assetId}/${recurringExpenseId}`);
    }

    // Cómo se llega, desde el resumen del mes del reporte de Tarjetas, al gasto con tarjeta del mes (Fase 10). Siempre en pesos: no lleva moneda.
    getCardReconciliation(month: string): Observable<CardReconciliation> {
        return this.http.get<CardReconciliation>(`${environment.apiBaseURL}/api/IncomeExpenseReport/CardReconciliation?month=${month}`);
    }

    getIncomeComposition(assetId: number, month: string): Observable<IncomeComposition> {
        return this.http.get<IncomeComposition>(`${environment.apiBaseURL}/api/IncomeExpenseReport/IncomeComposition/${assetId}?month=${month}`);
    }

    getIncomeByCategory(assetId: number, months: number): Observable<IncomeCategorySeries[]> {
        return this.http.get<IncomeCategorySeries[]>(`${environment.apiBaseURL}/api/IncomeExpenseReport/IncomeByCategory/${assetId}?months=${months}`);
    }

    getIncomeByCategoryAndDay(assetId: number, months: number): Observable<IncomeCategoryDay[]> {
        return this.http.get<IncomeCategoryDay[]>(`${environment.apiBaseURL}/api/IncomeExpenseReport/IncomeByCategoryAndDay/${assetId}?months=${months}`);
    }
}
