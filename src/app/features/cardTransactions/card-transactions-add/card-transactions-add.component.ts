import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CardTransactionsService } from '../services/card-transactions.service';
import { HttpClient } from '@angular/common/http';
import { Transaction } from 'src/app/features/transaction/models/transaction.model';
import { TransactionClassService } from 'src/app/features/transactionClass/services/transaction-class.service';
import { AssetService } from 'src/app/features/asset/services/asset.service';
import { CardService } from 'src/app/features/card/services/card.service';
import { CardTransactionsAdd } from '../models/cardTransactions-add.model';
import { SharedExpenseService } from 'src/app/features/shared-expenses/services/shared-expense.service';
import { SharedExpenseFormData, SplitInput } from 'src/app/features/shared-expenses/models/shared-expense.model';
import { BankPromotionFormData } from 'src/app/features/shared-expenses/bank-promotion-form/bank-promotion-form.component';
import { CardTransactionDiscountService } from 'src/app/features/card-transaction-discount/services/card-transaction-discount.service';
import { TripService } from 'src/app/features/trips/services/trip.service';
import { Trip } from 'src/app/features/trips/models/trip.model';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { NgIf, NgFor, DecimalPipe } from '@angular/common';
import { CurrencyInputDirective } from '../../../shared/directives/currency-input.directive';
import { BankPromotionFormComponent } from '../../shared-expenses/bank-promotion-form/bank-promotion-form.component';
import { SharedExpenseFormComponent } from '../../shared-expenses/shared-expense-form/shared-expense-form.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';
import { TagPickerComponent } from '../../../shared/components/tag-picker/tag-picker.component';
import { TagService } from 'src/app/features/tag/services/tag.service';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { FundCoverageService } from '../../funds/services/fund-coverage.service';
import { FundCoverSelection, noCover } from '../../funds/models/fund-coverage.model';
import { FundCoverFieldsComponent } from '../../funds/fund-cover/fund-cover-fields.component';
import { FundCoverPanelComponent } from '../../funds/fund-cover/fund-cover-panel.component';

@Component({
    selector: 'app-card-transactions-add',
    templateUrl: './card-transactions-add.component.html',
    styleUrls: ['./card-transactions-add.component.css'],
    imports: [LoadingComponent, NgIf, FormsModule, ReactiveFormsModule, NgFor, CurrencyInputDirective, BankPromotionFormComponent, SharedExpenseFormComponent, BackButtonComponent, DecimalPipe, SubmitButtonComponent, TagPickerComponent, RouterLink, FundCoverFieldsComponent, FundCoverPanelComponent]
})
export class CardTransactionsAddComponent implements OnInit {
  isLoading: boolean = true;
  isSubmitting: boolean = false;
  cardTransactionForm!: FormGroup;
  assets: any[] = [];
  expenseClasses: any[] = [];
  cards: any[] = [];
  trips: Trip[] = [];

  sharedExpenseActive: boolean = false;
  bankPromotionActive: boolean = false;
  sharedExpenseData: SharedExpenseFormData | null = null;
  bankPromotionData: BankPromotionFormData | null = null;
  sharedExpenseError: string = '';
  bankPromotionError: string = '';
  selectedTagIds: number[] = [];
  // Con qué fondo se paga la compra que se está cargando, y la que se guardó pero el fondo no pudo tomar.
  cover: FundCoverSelection = noCover();
  uncovered: { id: number; selection: FundCoverSelection; error: string } | null = null;

  constructor(
    private fb: FormBuilder,
    private cardTransactionService: CardTransactionsService,
    private transactionClassesService: TransactionClassService,
    private assetService: AssetService,
    private cardService: CardService,
    private sharedExpenseService: SharedExpenseService,
    private cardTransactionDiscountService: CardTransactionDiscountService,
    private tripService: TripService,
    private tagService: TagService,
    private fundCoverageService: FundCoverageService,
    private http: HttpClient,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.cardTransactionForm = this.fb.group({
      date: ['', Validators.required],
      asset: ['', Validators.required],
      totalAmount: ['', Validators.required],
      detail: ['', Validators.required],
      card: ['', Validators.required],
      expenseClass: ['', Validators.required],
      installments: [1],
      firstInstallmentDate: ['', Validators.required],
      lastInstallmentDate: [''],
      trip: [''],
    });

    //this.assignFirstInstallment();
    this.loadAssets();
    this.loadExpenseClasses();
    this.loadCards();
    this.loadTrips();
  }

  loadAssets() {
    this.assetService.getCardAssets().subscribe((data: any) => {
      this.assets = data;
    });
  }

  loadExpenseClasses() {
    this.transactionClassesService.getAllTransactionClasses().subscribe((data: any) => {
      this.expenseClasses = data.filter((item: any) => item.incExp === 'E');

      this.isLoading = false;
    });
  }

  loadCards() {
    this.cardService.getAllCards().subscribe((data: any) => {
      this.cards = data;
    });
  }

  loadTrips() {
    this.tripService.getAllTrips().subscribe((data) => {
      this.trips = data;
    });
  }

  get totalAmountForSharedExpense(): number {
    const raw = this.cardTransactionForm?.get('totalAmount')?.value;
    return parseFloat(raw) || 0;
  }

  get totalAmountForPersons(): number {
    const promoAmount = this.bankPromotionActive && this.bankPromotionData ? this.bankPromotionData.amount : 0;
    return this.totalAmountForSharedExpense - promoAmount;
  }

  // Solo se conoce el monto en dólares de una compra en dólares.
  get coverEstimateUsd(): number | null {
    const asset = this.assets.find(a => a.id === Number(this.cardTransactionForm?.get('asset')?.value));
    return asset?.name === 'Dolar Estadounidense' ? this.totalAmountForSharedExpense : null;
  }

  private coverPurchase(id: number, selection: FundCoverSelection): void {
    if (selection.fundId == null) return;
    this.fundCoverageService.save({ fundId: selection.fundId, targetKind: 'CARD_PURCHASE', targetId: id, amountUsd: selection.amountUsd }).subscribe({
      error: err => this.uncovered = { id, selection, error: err?.error?.message || 'No se pudo pagar con el fondo.' }
    });
  }

  onBankPromotionToggle(): void {
    if (!this.bankPromotionActive) {
      this.bankPromotionData = null;
      this.bankPromotionError = '';
    }
  }

  onBankPromotionChange(data: BankPromotionFormData | null): void {
    this.bankPromotionData = data;
    this.bankPromotionError = '';
  }

  onSharedExpenseToggle(): void {
    if (!this.sharedExpenseActive) {
      this.sharedExpenseData = null;
      this.sharedExpenseError = '';
    }
  }

  onSharedExpenseChange(data: SharedExpenseFormData | null): void {
    this.sharedExpenseData = data;
    this.sharedExpenseError = '';
  }

  onSubmit() {
    if (this.isSubmitting) return;

    const formValues = this.cardTransactionForm.value;

    if(formValues.date === '') {
      this.cardTransactionForm.controls['date'].setErrors({ 'incorrect': true });
    }

    if (formValues.asset === '') {
      this.cardTransactionForm.controls['asset'].setErrors({ 'incorrect': true });
    }

    if (formValues.card === '') {
      this.cardTransactionForm.controls['card'].setErrors({ 'incorrect': true });
    }

    if (formValues.expenseClass === '') {
      this.cardTransactionForm.controls['expenseClass'].setErrors({ 'incorrect': true });
    }

    if (formValues.detail === '') {
      this.cardTransactionForm.controls['detail'].setErrors({ 'incorrect': true });
    }

    if (formValues.totalAmount === '') {
      this.cardTransactionForm.controls['totalAmount'].setErrors({ 'incorrect': true });
    }

    if(formValues.firstInstallmentDate === '') {
      this.cardTransactionForm.controls['firstInstallmentDate'].setErrors({ 'incorrect': true });
    }

    if (formValues.installments === '') {
      this.cardTransactionForm.controls['installments'].setErrors({ 'incorrect': true });
    }

    var cardTransactionAdd: CardTransactionsAdd = {
      date: formValues.date,
      detail: formValues.detail,
      cardId: parseInt(formValues.card),
      transactionClassId: parseInt(formValues.expenseClass),
      assetId: parseInt(formValues.asset),
      totalAmount: parseFloat(formValues.totalAmount) || 0,
      installments: parseInt(formValues.installments) || 1,
      firstInstallment: formValues.firstInstallmentDate + '-01',
      lastInstallment: formValues.lastInstallmentDate + '-01',
      // Las suscripciones se cargan en "Fijos y suscripciones" (plan-gastos-recurrentes.md, D8).
      repeat: "NO",
      tripId: formValues.trip ? parseInt(formValues.trip, 10) : null
    };

    if (this.sharedExpenseActive && !this.sharedExpenseData) {
      this.sharedExpenseError = 'Debe agregar al menos una persona con monto válido.';
      return;
    }

    if (this.bankPromotionActive && !this.bankPromotionData) {
      this.bankPromotionError = 'Debe completar los datos de la promoción bancaria.';
      return;
    }

    const splits: SplitInput[] = this.sharedExpenseData?.splits ?? [];
    const createSharedExpense = splits.length > 0;
    const createDiscount = this.bankPromotionActive && !!this.bankPromotionData;
    const sharedExpenseNotes = this.sharedExpenseData?.notes ?? '';
    const bankPromotionData = this.bankPromotionData;

    const cover = { ...this.cover };
    this.uncovered = null;
    this.isSubmitting = true;
    this.cardTransactionService.addCardTransaction(cardTransactionAdd).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        // Gasto compartido con personas y promoción bancaria son recursos independientes:
        // cada uno se crea contra su propio endpoint y reporta su propio error sin bloquear al otro.
        const extras: Observable<unknown>[] = [];
        if (createSharedExpense) {
          extras.push(this.sharedExpenseService.createSharedExpenseCard({
            cardTransactionId: response.id,
            notes: sharedExpenseNotes,
            splits
          }).pipe(catchError((err) => {
            this.sharedExpenseError = err?.error?.message || 'Error al guardar el gasto compartido.';
            return of(null);
          })));
        }

        if (createDiscount && bankPromotionData) {
          extras.push(this.cardTransactionDiscountService.create({
            cardTransactionId: response.id,
            amount: bankPromotionData.amount,
            creditTarget: bankPromotionData.creditTarget,
            accountId: bankPromotionData.accountId,
            date: bankPromotionData.date,
            notes: bankPromotionData.notes
          }).pipe(catchError((err) => {
            this.bankPromotionError = err?.error?.message || 'Error al guardar la promoción bancaria.';
            return of(null);
          })));
        }

        // El fondo va después del reparto y la promoción: paga tu parte.
        (extras.length ? forkJoin(extras) : of([])).subscribe(() => this.coverPurchase(response.id, cover));

        // Etiquetas: recurso independiente igual que gasto compartido y promoción bancaria,
        // un error acá no debe bloquear el alta ya confirmada del consumo.
        this.selectedTagIds.forEach((tagId) => {
          this.tagService.assignToCardTransaction(tagId, response.id).subscribe({
            error: () => this.toastService.error('Error al asignar una etiqueta al consumo.')
          });
        });

        this.cardTransactionForm.reset();
        this.cardTransactionForm.controls['totalAmount'].setValue(0);
        this.cardTransactionForm.controls['installments'].setValue(1);
        this.cardTransactionForm.controls['trip'].setValue('');
        this.sharedExpenseActive = false;
        this.bankPromotionActive = false;
        this.sharedExpenseData = null;
        this.bankPromotionData = null;
        this.sharedExpenseError = '';
        this.bankPromotionError = '';
        this.selectedTagIds = [];
        this.cover = noCover();
        this.toastService.success('Gasto Tarjeta agregado correctamente');
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg = err?.error?.message || 'Error al guardar el gasto de tarjeta.';
        this.toastService.error(msg);
      }
    });
  }

  updateInstallments() {
    const first: string = this.cardTransactionForm.value.firstInstallmentDate;
    if (!first) return;

    const [year, month] = first.split('-').map(Number);

    // Crear la fecha en el primer día del mes seleccionado
    const firstInstallmentDate = new Date(year, month - 1, 1);

    let lastInstallmentDate = new Date(firstInstallmentDate);

    lastInstallmentDate.setMonth(firstInstallmentDate.getMonth() + this.cardTransactionForm.value.installments - 1);

    this.cardTransactionForm.controls['lastInstallmentDate'].setValue(this.formatDateToMonth(lastInstallmentDate));
  }

  assignFirstInstallment() {
    // Se dispara tanto al cambiar la fecha como al cambiar la tarjeta (el cálculo depende de
    // ambas); si todavía no hay fecha cargada no hay nada que calcular.
    if (!this.cardTransactionForm.controls['date'].value) return;

    const date = new Date(this.cardTransactionForm.controls['date'].value);
    const cardId = parseInt(this.cardTransactionForm.controls['card'].value);
    const selectedCard = this.cards.find((c: any) => c.id === cardId);

    // Si la tarjeta tiene cierre propio cargado (Fase 1-4), se usa ese dato; si no, fallback al último jueves del mes.
    let closingReference: Date;
    if (selectedCard?.nextClosingDate) {
      const [closingYear, closingMonth, closingDay] = selectedCard.nextClosingDate.substring(0, 10).split('-').map(Number);
      closingReference = new Date(closingYear, closingMonth - 1, closingDay);
    } else {
      closingReference = this.getLastThursday(date.getFullYear(), date.getMonth());
    }

    // Comparación de fechas completa en lugar de solo días.
    // El mes de la cuota se calcula a partir del mes del CIERRE, no del mes del gasto: con un
    // cierre propio cargado, ambos pueden caer en meses distintos (ej. gasto el 26/07 con cierre
    // el 18/08 -> el resumen que corresponde es el que cierra en agosto, no julio).
    // El mes del resumen que cierra en closingReference no se deduce del mes del cierre (un resumen
    // que cierra el 1/10 es el de septiembre): si hay pagos registrados, es el que sigue al último
    // pagado. Sin pagos se usa el mes del cierre.
    let statementMonth = new Date(closingReference.getFullYear(), closingReference.getMonth());
    if (selectedCard?.nextStatementMonth) {
      const [statementYear, statementMonthNumber] = selectedCard.nextStatementMonth.substring(0, 10).split('-').map(Number);
      statementMonth = new Date(statementYear, statementMonthNumber - 1);
    }

    if (date > closingReference) {
      const nextMonthDate = new Date(statementMonth.getFullYear(), statementMonth.getMonth() + 1);
      this.cardTransactionForm.controls['firstInstallmentDate'].setValue(this.formatDateToMonth(nextMonthDate));
    } else {
      this.cardTransactionForm.controls['firstInstallmentDate'].setValue(this.formatDateToMonth(statementMonth));
    }

    this.updateInstallments();
  }

  // Función para obtener el último jueves del mes
  getLastThursday(year: number, month: number): Date {
    const lastDayOfMonth = new Date(year, month + 1, 0);

    // Retrocede hasta encontrar el último jueves
    while (lastDayOfMonth.getDay() !== 4) {
      lastDayOfMonth.setDate(lastDayOfMonth.getDate() - 1);
    }

    return lastDayOfMonth;
  }

  // Formatea la fecha a "YYYY-MM" para el campo de tipo month
  formatDateToMonth(date: Date): string {
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${year}-${month}`;
  }
}
