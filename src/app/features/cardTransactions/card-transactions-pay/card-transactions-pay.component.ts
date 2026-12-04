import { Component, OnInit, ViewChild } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, FormArray, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AccountService } from 'src/app/features/account/services/account.service';
import { CardService } from 'src/app/features/card/services/card.service';
import { CardTransactionsService } from '../services/card-transactions.service';
import { CardStatementOutcome, CardStatementOutcomeKind, CardTransactionPaymentList } from '../models/CardTransactionPayment-List.model';
import { monthLabel, nextMonthValue } from '../../recurring-expenses/utils/recurring-expense.utils';
import { TransactionClassService } from 'src/app/features/transactionClass/services/transaction-class.service';
import { AssetService } from 'src/app/features/asset/services/asset.service';
import { TmplAstVariable } from '@angular/compiler';
import { SharedExpenseService } from 'src/app/features/shared-expenses/services/shared-expense.service';
import { CardTransactionDiscountService } from 'src/app/features/card-transaction-discount/services/card-transaction-discount.service';
import { CardPendingCredit } from 'src/app/features/card-transaction-discount/models/card-transaction-discount.model';
import { catchError, merge, of, switchMap } from 'rxjs';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { NgIf, NgFor, DatePipe } from '@angular/common';
import { CurrencyInputDirective } from '../../../shared/directives/currency-input.directive';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';
import { PurchaseDifferenceDialogComponent } from '../purchase-difference-dialog/purchase-difference-dialog.component';
import { PurchaseDifference, PurchaseDifferenceChoice, PurchaseDifferencePerson, differenceThreshold } from '../models/purchase-difference.model';

// Lo que el usuario respondió sobre la diferencia de una cuota editada (plan-repartos-y-descuentos-faltantes.md, D5 y Fase 15). Contestar es
// obligatorio.
interface RowDifference {
  // Cuota menos lo pagado en el momento de responder: si el monto cambia, la respuesta ya no vale y se vuelve a preguntar.
  amount: number;
  state: 'Discount' | 'People' | 'FixTotal';
  people?: PurchaseDifferencePerson[];
}

@Component({
    selector: 'app-card-transactions-pay',
    templateUrl: './card-transactions-pay.component.html',
    styleUrls: ['./card-transactions-pay.component.css'],
    imports: [LoadingComponent, NgIf, FormsModule, ReactiveFormsModule, NgFor, CurrencyInputDirective, BackButtonComponent, DatePipe, CurrencyFiatFormatPipe, SubmitButtonComponent, PurchaseDifferenceDialogComponent]
})
export class CardTransactionsPayComponent implements OnInit {
  isLoading: boolean = true;
  isSubmitting: boolean = false;
  cardPaymentForm!: FormGroup;
  cards: any[] = [];
  accounts: any[] = [];
  transactionClasses: any[] = [];
  assets: any[] = [];
  cardTransactions: CardTransactionPaymentList[] = [];
  selectedPaymentAssets: string | null = null;
  reimbursementsPreview: number = 0;
  cardPendingCredit: CardPendingCredit | null = null;
  gastosAutoCalculados: boolean = true;
  hasQueriedResumen: boolean = false;
  noExpensesForm!: FormGroup;
  isSubmittingEmptyMonth: boolean = false;

  // Lo que se puede contestar sobre una suscripción esperada que no vino (plan-gastos-recurrentes.md, D5).
  readonly outcomeOptions: { value: CardStatementOutcomeKind; label: string }[] = [
    { value: 'DEFERRED', label: 'Se atrasó: viene en el próximo resumen' },
    { value: 'NO_CHARGE', label: 'Ese mes no se cobró' },
    { value: 'CANCELLED', label: 'La di de baja' },
    { value: 'PENDING', label: 'Todavía no sé' }
  ];

  @ViewChild('differenceDialog') differenceDialog?: PurchaseDifferenceDialogComponent;
  // La respuesta de cada cuota editada con una diferencia, y la cuota por la que se está preguntando ahora.
  private rowDifferences = new Map<AbstractControl, RowDifference>();
  private askingRow: { control: AbstractControl; difference: number } | null = null;

  constructor(
    private fb: FormBuilder,
    private cardService: CardService,
    private accountService: AccountService,
    private assetService: AssetService,
    private transactionClassService: TransactionClassService,
    private cardTransactionService: CardTransactionsService,
    private sharedExpenseService: SharedExpenseService,
    private cardTransactionDiscountService: CardTransactionDiscountService,
    private toastService: ToastService
  ) { }

  get cardTransactionsArray(): FormArray {
    return this.cardPaymentForm.get('cardTransactionsArray') as FormArray;
  }

  ngOnInit(): void {  
    const today = new Date();
    const month = today.getMonth();
    const year = today.getFullYear();
    const formattedMonth = month === 0 ? `${year - 1}-12` : `${year}-${month < 10 ? '0' + month : month}`;

    this.cardPaymentForm = this.fb.group({
      card: ['', Validators.required],
      paymentMonth: [formattedMonth, Validators.required],
      date: [new Date().toISOString().split('T')[0], Validators.required],
      account: ['', Validators.required],
      paymentAssets: ['', Validators.required],
      pesosPayment: ['', Validators.required],
      cardExpenses: [''],
      cardCreditApplied: [0],
      // Obligatorias (hotfix 2026-10-14): si el pago se registra sin ellas la tarjeta queda con el cierre
      // viejo y el aviso de vencimiento sigue apareciendo aunque el mes ya esté pagado.
      nextClosingDate: ['', Validators.required],
      nextDueDate: ['', Validators.required],
      cardTransactionsArray: this.fb.array([])
    });

    // Tarjeta sin gastos este mes (plan-tarjeta-sin-gastos.md): formulario propio, separado del pago,
    // para no arrastrar nextClosingDate/nextDueDate del pago normal.
    this.noExpensesForm = this.fb.group({
      nextClosingDate: ['', Validators.required],
      nextDueDate: ['', Validators.required]
    });

    this.loadCards();
    this.loadAccounts();
    this.loadAssets();
    this.loadTransactionClasses();
    

    // switchMap cancela la consulta anterior si card/paymentMonth cambian antes de que responda,
    // evitando que una respuesta vieja pise la tabla con datos de otra cuota/mes.
    merge(
      this.cardPaymentForm.get('card')!.valueChanges,
      this.cardPaymentForm.get('paymentMonth')!.valueChanges
    ).pipe(
      switchMap(() => {
        const card = this.cardPaymentForm.get('card')?.value;
        const paymentMonth = this.cardPaymentForm.get('paymentMonth')?.value;

        this.cardTransactionsArray.clear();
        this.hasQueriedResumen = false;
        this.noExpensesForm.reset();

        return card && paymentMonth
          ? this.cardTransactionService.getPaymentCardTransactions(card, paymentMonth).pipe(
              catchError(() => of(null))
            )
          : of(null);
      })
    ).subscribe((data) => {
      if (!data) return;

      this.cardTransactions = data;
      this.populateCardTransactionsArray(this.cardTransactions);
      this.hasQueriedResumen = true;

      if (this.selectedPaymentAssets) {
        this.updateEditOptions();
      }

      this.loadReimbursementsPreview(this.cardTransactions);

      this.suggestNextDates();
    });

    this.cardPaymentForm.get('paymentAssets')?.valueChanges.subscribe((value) => {
      this.selectedPaymentAssets = value;
      this.updateEditOptions();
    });
    // El saldo a favor es de la tarjeta, no del mes: se recarga solo al cambiar de tarjeta.
    this.cardPaymentForm.get('card')!.valueChanges.subscribe((cardId) => {
      this.cardPendingCredit = null;
      this.cardPaymentForm.get('cardCreditApplied')?.setValue(0, { emitEvent: false });
      if (!cardId) return;

      this.cardTransactionDiscountService.getPendingCredit(cardId).subscribe({
        next: (credit) => {
          this.cardPendingCredit = credit;
          this.gastosAutoCalculados = true;
          this.updateCardExpenses();
        },
        error: () => { this.cardPendingCredit = null; }
      });
    });

    this.cardPaymentForm.get('cardCreditApplied')?.valueChanges.subscribe(() => this.updateCardExpenses());
    this.cardPaymentForm.get('pesosPayment')?.valueChanges.subscribe(() => this.updateCardExpenses());
    this.cardPaymentForm.get('cardTransactionsArray')?.valueChanges.subscribe(() => this.updateCardExpenses());    
  }

  loadCards() {
    this.cardService.getAllCards().subscribe((data: any) => {
      this.cards = data;

      this.isLoading = false;
    });
  }

  loadAssets() {
    this.assetService.getCardAssets().subscribe((data: any) => {
      this.assets = data;
    });
  }

  loadTransactionClasses() {
    this.transactionClassService.getAllTransactionClasses().subscribe((data: any) => {

      this.transactionClasses = data.filter((transactionClass: any) => transactionClass.incExp === 'E');
    });
  }

  loadAccounts() {
    this.accountService.getAccountByTypeName("Moneda").subscribe((data: any) => {
      this.accounts = data;
    });
  }

  private loadReimbursementsPreview(transactions: CardTransactionPaymentList[]): void {
    this.reimbursementsPreview = 0;

    // Una suscripción puede traer dos filas de la misma compra (un mes atrasado y el actual): se consulta una vez.
    transactions
      .filter((t, i) => t.cardTransactionId && transactions.findIndex(o => o.cardTransactionId === t.cardTransactionId) === i)
      .forEach(t => {
        this.sharedExpenseService.getByCardTransactionId(t.cardTransactionId).subscribe({
          next: (detail) => {
            const applicable = detail.splits.reduce((sum, s) => {
              const available = s.amountReimbursed - (s.amountApplied || 0);
              const installmentCap = s.installmentSplitAmount || 0;
              const toApply = Math.min(Math.max(available, 0), installmentCap);
              return sum + toApply;
            }, 0);
            this.reimbursementsPreview = Math.round((this.reimbursementsPreview + applicable) * 100) / 100;
          },
          error: () => { /* esta CardTransaction no tiene gasto compartido */ }
        });

        // El descuento/promoción bancaria viene pre-particionado por cuota exacta (FIFO);
        // solo cuenta lo que esté etiquetado para el installmentNumber que se está pagando ahora.
        this.cardTransactionDiscountService.getByCardTransactionId(t.cardTransactionId).subscribe({
          next: (detail) => {
            const applicable = detail.installments
              .filter(i => i.installmentNumber === t.installmentNumber)
              .reduce((sum, i) => sum + i.amount, 0);
            this.reimbursementsPreview = Math.round((this.reimbursementsPreview + applicable) * 100) / 100;
          },
          error: () => { /* esta CardTransaction no tiene descuento/promoción bancaria */ }
        });
      });
  }

  get cardCreditApplied(): number {
    const value = parseFloat(this.cardPaymentForm.get('cardCreditApplied')?.value);
    return isNaN(value) ? 0 : value;
  }

  get cardCreditAvailable(): number {
    return this.cardPendingCredit?.totalPending ?? 0;
  }

  get cardCreditRemaining(): number {
    return Math.round((this.cardCreditAvailable - this.cardCreditApplied) * 100) / 100;
  }

  get netPesosAfterReimbursement(): number {
    const totals = this.getTotalValues();
    return Math.round((totals.totalPesos - this.reimbursementsPreview - this.cardCreditApplied) * 100) / 100;
  }

  // Sin gastos pendientes ni saldo a favor que aplicar: no hay nada que pagar este mes. Las suscripciones ya cobradas por adelantado no se
  // esperan: mientras no se tilden, tampoco son un gasto del mes.
  get showEmptyMonthPanel(): boolean {
    return this.hasQueriedResumen && this.cardCreditAvailable === 0
      && this.cardTransactionsArray.controls.every(control => control.get('alreadyCharged')?.value && !control.get('pay')?.value);
  }

  // Sugiere el próximo período sumando un mes a las fechas actuales de la tarjeta; quedan editables
  // por si el ciclo de esa tarjeta no es un mes calendario exacto (D7 del plan).
  private suggestNextDates(): void {
    const cardId = this.cardPaymentForm.get('card')?.value;
    const card = this.cards.find((c) => String(c.id) === String(cardId));
    if (!card) return;

    const suggested = {
      nextClosingDate: this.addOneMonthToDateString(card.nextClosingDate),
      nextDueDate: this.addOneMonthToDateString(card.nextDueDate)
    };
    this.noExpensesForm.patchValue(suggested);
    this.cardPaymentForm.patchValue(suggested, { emitEvent: false });
  }

  private addOneMonthToDateString(dateStr: string | null): string {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.substring(0, 10).split('-').map(Number);
    const date = new Date(year, month - 1, day);
    date.setMonth(date.getMonth() + 1);
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  populateCardTransactionsArray(cardTransactions: CardTransactionPaymentList[]) {
    const cardTransactionsArray = this.cardTransactionsArray;
    cardTransactionsArray.clear();
    this.rowDifferences.clear();

    cardTransactions.forEach(transaction => cardTransactionsArray.push(this.createRow(transaction)));
  }

  private createRow(transaction: CardTransactionPaymentList, isSecondCharge: boolean = false): FormGroup {
    return this.fb.group({
      cardTransactionId: [transaction.cardTransactionId],
      installmentNumber: [transaction.installmentNumber],
      date: [transaction.date],
      transactionClassId: [transaction.transactionClassId],
      transactionClass: [transaction.transactionClass],
      detail: [transaction.detail],
      assetId: [transaction.assetId],
      asset: [transaction.asset],
      installment: [transaction.installment],
      installmentAmount: [{ value: transaction.installmentAmount, disabled: true }],
      valueInPesos: [{ value: transaction.valueInPesos, disabled: true }],
      pay: !(transaction.alreadyCharged || transaction.coveredByPurchase),
      isManual: false,
      originalInstallmentAmount: [transaction.installmentAmount],
      originalValueInPesos: [transaction.valueInPesos],
      recurringExpenseId: [transaction.recurringExpenseId ?? null],
      recurringMonth: [transaction.recurringMonth ?? null],
      alreadyCharged: [!!transaction.alreadyCharged],
      coveredByPurchase: [!!transaction.coveredByPurchase],
      isSecondCharge: [isSecondCharge],
      secondChargeKind: [''],
      outcome: [''],
      purchaseOutcome: ['']
    });
  }


  updateEditOptions() {
    const paymentAssets = this.selectedPaymentAssets;
    // Al cambiar cómo se paga se vuelve a los valores originales de las cuotas: lo respondido sobre una diferencia ya no vale.
    this.rowDifferences.clear();

    this.cardTransactionsArray.controls.forEach((control) => {
      this.setEditableAmount(control);

      const originalInstallmentAmount = control.get('originalInstallmentAmount')?.value;
      const originalValueInPesos = control.get('originalValueInPesos')?.value;
      if (paymentAssets === 'Pesos') {
        control.get('installmentAmount')?.setValue(originalInstallmentAmount);
      } else if (paymentAssets === 'Pesos+Dolar') {
        control.get('valueInPesos')?.setValue(originalValueInPesos);
      } else {
        control.get('installmentAmount')?.setValue(originalInstallmentAmount);
        control.get('valueInPesos')?.setValue(originalValueInPesos);
      }
    });

    this.refreshCurrencyFormat();
  }

  // Pagando en pesos se edita el valor en pesos; pagando en pesos y dólares, el monto de la cuota.
  private setEditableAmount(control: AbstractControl): void {
    const toggle = (name: string, enabled: boolean) => enabled ? control.get(name)?.enable() : control.get(name)?.disable();
    toggle('valueInPesos', this.selectedPaymentAssets === 'Pesos');
    toggle('installmentAmount', this.selectedPaymentAssets === 'Pesos+Dolar');
  }

  // Método para actualizar el formato
refreshCurrencyFormat() {
  setTimeout(() => {
    this.cardTransactionsArray.controls.forEach((control) => {
      control.get('installmentAmount')?.updateValueAndValidity();
      control.get('valueInPesos')?.updateValueAndValidity();
    });
  }, 0);
}

  // El control puede guardar el número ya formateado por appCurrencyInput ("22.777,48"), porque la
  // directiva escribe sobre el DOM. Se interpreta con el mismo criterio que usa ella.
  private parseAmount(value: any): number {
    if (value === null || value === undefined || value === '') return 0;
    if (typeof value === 'number') return value;

    const texto = String(value);
    let normalizado: string;
    if (texto.includes('.') && texto.includes(',')) {
      normalizado = texto.replace(/\./g, '').replace(',', '.');
    } else if (texto.includes('.')) {
      normalizado = texto.replace(/,/g, '');
    } else {
      normalizado = texto.replace(',', '.');
    }

    const numero = parseFloat(normalizado);
    return isNaN(numero) ? 0 : numero;
  }

  // Con un pago de $0 ese número deja de traer información: el resumen pudo haber tenido impuestos
  // que el saldo a favor también cubrió. Ahí los gastos pasan a completarse a mano y el crédito
  // usado se deduce de ellos. En cualquier otro caso los gastos se siguen calculando solos.
  get gastosEditables(): boolean {
    return this.cardCreditAvailable > 0
      && this.parseAmount(this.cardPaymentForm?.get('pesosPayment')?.value) === 0;
  }

  onGastosManuallyChanged(): void {
    this.gastosAutoCalculados = false;
    this.updateCardExpenses();
  }

  updateCardExpenses() {
    const pesosPaymentRaw = this.cardPaymentForm.get('pesosPayment')?.value;
    const paymentAssets = this.selectedPaymentAssets;

    if (pesosPaymentRaw !== '' && pesosPaymentRaw !== null && paymentAssets != null) {

      const cardTransactionsArray = this.cardTransactionsArray;

      //recorrer cardTransactionsArray y sumar installmentamount
      let total = 0;


      cardTransactionsArray.controls.forEach((control) => {



        if(parseInt(control.get('assetId')?.value) === 1 && control.get('asset')?.value === '') {
          control.get('asset')!.setValue('Peso Argentino');
        } else if (control.get('assetId')?.value === 2 && control.get('asset')?.value === '') {
          control.get('asset')!.setValue('Dolar Estadounidense');
        }

        if (control.get('pay')?.value) {
          if (paymentAssets === 'Pesos') {
            total += parseFloat(control.get('valueInPesos')?.value);
          } else if (paymentAssets === 'Pesos+Dolar') {

            if(control.get('asset')?.value === 'Peso Argentino' || control.get('assetId')?.value === 1){

              total += parseFloat(control.get('installmentAmount')?.value);
            }
          }
        }
      });

      const pago = this.parseAmount(pesosPaymentRaw);
      const disponible = this.cardCreditAvailable;
      const creditControl = this.cardPaymentForm.get('cardCreditApplied');
      const gastosControl = this.cardPaymentForm.get('cardExpenses');

      // El banco aplica el saldo a favor solo, contra el total del resumen, y lo que sobra queda para
      // el mes siguiente. No es una decisión del usuario, así que se deduce en vez de pedirse.
      if (this.gastosEditables) {
        // Pago $0: el crédito cubrió cuotas + impuestos. Los impuestos los pone el usuario.
        if (this.gastosAutoCalculados) {
          gastosControl?.setValue(0, { emitEvent: false });
        }

        const gastos = this.parseAmount(gastosControl?.value);
        const credito = Math.round((total + gastos) * 100) / 100;
        creditControl?.setValue(credito, { emitEvent: false });
        return;
      }

      // Pago > $0: si hubiera quedado saldo a favor, el banco lo habría aplicado y habrías pagado
      // menos. Así que se usó todo el disponible, y la diferencia son los gastos e impuestos.
      const credito = disponible;
      creditControl?.setValue(credito, { emitEvent: false });

      if(total > pago + credito){
        this.gastosAutoCalculados = true;
        gastosControl?.setValue('Datos Incorrectos', { emitEvent: false });
        return;
      }

      var cardExpenses = pago + credito - total;

      cardExpenses = Math.round(cardExpenses * 100) / 100;

      this.gastosAutoCalculados = true;
      gastosControl?.setValue(cardExpenses, { emitEvent: false });

    }
  }

  addManualEntry() {
    // Chequear si la tabla tiene valores previamente
    if (this.cardTransactionsArray.length === 0) {
      this.toastService.error('La tabla está vacía. Debes tener al menos una fila existente antes de agregar una manual.');
      return;
    }


    const manualEntry = this.fb.group({
      cardTransactionId: [0],
      installmentNumber: [0],
      date: [''],
      transactionClassId: [''],
      transactionClass: [''],
      detail: [''],
      assetId: [''],
      asset: [''],
      installment: ['1/1'],        
      installmentAmount: [''],
      valueInPesos: [''],
      pay: true,
      isManual: true

    })

    this.cardTransactionsArray.push(manualEntry);

    this.updateEditOptions();
  }

  get hasManualRows(): boolean {
    return this.cardTransactionsArray.controls.some(control => control.get('isManual')?.value);
  }

  //remove last manual entry
  removeManualEntry() {
    if (!this.hasManualRows) {
      this.toastService.error('No hay filas manuales para eliminar.');
      return;
    }

    const lastManualEntry = this.cardTransactionsArray.controls[this.cardTransactionsArray.length - 1];
    if (lastManualEntry.get('isManual')?.value) {
      this.cardTransactionsArray.removeAt(this.cardTransactionsArray.length - 1);
    } else {
      this.toastService.error('La última fila no es una fila manual.');
    }
  }

  // ── Suscripciones: lo que se esperaba contra lo que vino (plan-gastos-recurrentes.md, D5) ──────────────────────────────────────────────

  isSubscription(control: AbstractControl): boolean {
    return control.get('installment')?.value === 'Recurrente';
  }

  // Una fila de ficha que el resumen tiene que traer: si no se paga, hay que decir qué pasó.
  private isExpected(control: AbstractControl): boolean {
    return this.isSubscription(control) && !!control.get('recurringExpenseId')?.value
      && !control.get('alreadyCharged')?.value && !control.get('coveredByPurchase')?.value && !control.get('isSecondCharge')?.value;
  }

  asksWhatHappened(control: AbstractControl): boolean {
    return this.isExpected(control) && !control.get('pay')?.value;
  }

  // Una compra común destildada: si no se dice que viene en el próximo resumen, su cuota queda sin pagar en un mes ya cerrado y ningún
  // resumen la vuelve a traer (hotfix/compra-al-proximo-resumen).
  asksIfItComesNext(control: AbstractControl): boolean {
    return !control.get('pay')?.value && !control.get('isManual')?.value && !this.isSubscription(control)
      && !control.get('recurringExpenseId')?.value && (parseInt(control.get('cardTransactionId')?.value) || 0) > 0;
  }

  // Un segundo cobro de un mes (o uno sobre un mes ya cobrado): es el del mes siguiente, o uno de más.
  asksWhichCharge(control: AbstractControl): boolean {
    return !!control.get('pay')?.value && (!!control.get('alreadyCharged')?.value || !!control.get('isSecondCharge')?.value);
  }

  canComeTwice(control: AbstractControl): boolean {
    if (!this.isExpected(control) || !control.get('pay')?.value) return false;
    if (this.monthOf(control) !== this.statementMonth) return false;
    return !this.secondChargeOf(control);
  }

  addSecondCharge(control: AbstractControl): void {
    const values = (control as FormGroup).getRawValue();
    const second = this.createRow({
      ...values,
      installmentAmount: values.originalInstallmentAmount,
      valueInPesos: values.originalValueInPesos,
      alreadyCharged: false,
      coveredByPurchase: false
    }, true);
    this.cardTransactionsArray.insert(this.cardTransactionsArray.controls.indexOf(control) + 1, second);
    this.setEditableAmount(second);
    this.refreshCurrencyFormat();
  }

  removeSecondCharge(control: AbstractControl): void {
    const index = this.cardTransactionsArray.controls.indexOf(control);
    if (index >= 0) this.cardTransactionsArray.removeAt(index);
    this.rowDifferences.delete(control);
  }

  // Lo contestado deja de valer al tildar o destildar; sin el primer cobro no hay un segundo.
  onPayChange(control: AbstractControl, pay: boolean): void {
    control.get(pay ? 'outcome' : 'secondChargeKind')?.setValue('');
    if (pay) control.get('purchaseOutcome')?.setValue('');
    if (pay) return;

    const second = this.secondChargeOf(control);
    if (second && this.isExpected(control) && this.monthOf(control) === this.statementMonth) this.removeSecondCharge(second);
  }

  private secondChargeOf(control: AbstractControl): AbstractControl | undefined {
    const expenseId = control.get('recurringExpenseId')?.value;
    return this.cardTransactionsArray.controls.find(other =>
      other.get('isSecondCharge')?.value && other.get('recurringExpenseId')?.value === expenseId);
  }

  // "2026-11"
  private get statementMonth(): string {
    return String(this.cardPaymentForm.get('paymentMonth')?.value ?? '').substring(0, 7);
  }

  private monthOf(control: AbstractControl): string {
    return String(control.get('recurringMonth')?.value ?? '').substring(0, 7);
  }

  // El mes de una suscripción atrasada que viene en este resumen, o null.
  lateMonthLabel(control: AbstractControl): string | null {
    const month = this.monthOf(control);
    return this.isSubscription(control) && month && month < this.statementMonth ? monthLabel(month) : null;
  }

  get statementMonthLabel(): string {
    return monthLabel(this.statementMonth);
  }

  get nextMonthLabel(): string {
    return this.statementMonth ? monthLabel(nextMonthValue(this.statementMonth)) : '';
  }

  // Lo que falta contestar de las suscripciones antes de poder pagar, o null.
  private subscriptionProblem(): string | null {
    const rows = this.cardTransactionsArray.controls;
    for (const row of rows) {
      const name = row.get('detail')?.value;
      if (this.asksWhichCharge(row) && !row.get('secondChargeKind')?.value) {
        return `Indicá a qué corresponde el segundo cobro de ${name}.`;
      }
      if (this.asksWhatHappened(row) && !row.get('outcome')?.value) {
        return `Decí qué pasó con ${name}, que no vino en este resumen.`;
      }
      if (this.asksIfItComesNext(row) && !row.get('purchaseOutcome')?.value) {
        return `Decí si ${name}, que no pagás en este resumen, viene en el próximo.`;
      }
    }

    // La baja termina el mes anterior al del resumen: nada de ahí en adelante se puede cobrar.
    const cancelled = rows.filter(row => this.asksWhatHappened(row) && row.get('outcome')?.value === 'CANCELLED');
    for (const row of cancelled) {
      const charged = rows.some(other => other.get('pay')?.value && this.isSubscription(other)
        && other.get('recurringExpenseId')?.value === row.get('recurringExpenseId')?.value
        && (this.monthOf(other) >= this.statementMonth || other.get('secondChargeKind')?.value === 'NEXT'));
      if (charged) return `${row.get('detail')?.value} no se puede dar de baja y cobrar en el mismo resumen.`;
    }
    return null;
  }

  private recurringOutcomes(): CardStatementOutcome[] {
    return this.cardTransactionsArray.controls
      .filter(control => this.asksWhatHappened(control))
      .map(control => ({
        recurringExpenseId: control.get('recurringExpenseId')!.value,
        month: control.get('recurringMonth')?.value,
        outcome: control.get('outcome')!.value
      }));
  }


  isRowIncomplete(row: FormGroup): boolean {
    // Verificar si la fila tiene todos los campos requeridos, sin tener en cuenta las filas con input deshabilitados

    

    var result = !row.get('date')?.value || !row.get('transactionClassId')?.value || !row.get('detail')?.value || !row.get('assetId')?.value;
    
    if(result) {
      return result;
    }

    if (this.selectedPaymentAssets === 'Pesos') {
      result = !row.get('valueInPesos')?.value;
    } else if (this.selectedPaymentAssets === 'Pesos+Dolar') {
      result = !row.get('installmentAmount')?.value;
    }
    
    return result;
  
  }


  getTotalValues() {
    let totalPesos = 0;
    let totalDollars = 0;


   
    this.cardTransactionsArray.controls.forEach((control) => {
      

      if (control.get('pay')?.value) {
        if (this.selectedPaymentAssets === 'Pesos') {
          totalPesos += parseFloat(control.get('valueInPesos')?.value);
        } else if (this.selectedPaymentAssets === 'Pesos+Dolar') {
          if (Number(control.get('assetId')?.value) === 1) {
            totalPesos += parseFloat(control.get('installmentAmount')?.value);
          }
          else if (Number(control.get('assetId')?.value) === 2){
            totalDollars += parseFloat(control.get('installmentAmount')?.value);
          }          
        }

      }
    });

    return {
      totalPesos,
      totalDollars
    };
  }

  onSubmit() {
    if (this.isSubmitting) return;

    // if (this.cardPaymentForm.invalid) {
    //   alert('Datos incorrectos');
    //   return;
    // }

    const formValues = this.cardPaymentForm.value;

    if (formValues.card === '') {
      this.cardPaymentForm.controls['card'].setErrors({ 'incorrect': true });
      return;
    }

    if (formValues.paymentMonth === '') {
      this.cardPaymentForm.controls['paymentMonth'].setErrors({ 'incorrect': true });
      return;
    }

    if (formValues.date === '') {
      this.cardPaymentForm.controls['date'].setErrors({ 'incorrect': true });
      return;
    }

    if (formValues.account === '') {
      this.cardPaymentForm.controls['account'].setErrors({ 'incorrect': true });
      return;
    }

    if (formValues.paymentAssets === '') {
      this.cardPaymentForm.controls['paymentAssets'].setErrors({ 'incorrect': true });
      return;
    }

    // Un pago de $0 es valido cuando el saldo a favor de la tarjeta cubrio el resumen entero.
    // Un pago de $0 es válido cuando el saldo a favor de la tarjeta cubrió el resumen entero.
    const minimoPago = this.cardCreditApplied > 0 ? 0 : 0.01;
    if (formValues.pesosPayment === '' || formValues.pesosPayment === null
        || this.parseAmount(formValues.pesosPayment) < minimoPago) {
      this.cardPaymentForm.controls['pesosPayment'].setErrors({ 'incorrect': true });
      return;
    }

    // 'Datos Incorrectos' es el centinela que pone updateCardExpenses cuando los números no cierran.
    const gastosCrudos = formValues.cardExpenses;
    const gastosInvalidos = gastosCrudos === '' || gastosCrudos === null
      || String(gastosCrudos) === 'Datos Incorrectos'
      || this.parseAmount(gastosCrudos) < 0;
    if (gastosInvalidos) {
      this.cardPaymentForm.controls['cardExpenses'].setErrors({ 'incorrect': true });
      return;
    }


    if (this.cardCreditApplied > this.cardCreditAvailable) {
      this.toastService.error('El saldo a favor aplicado supera el disponible en la tarjeta.');
      return;
    }

    // Un input date con la fecha a medio tipear devuelve '' aunque en pantalla se vean números.
    const nextClosingDate = formValues.nextClosingDate;
    const nextDueDate = formValues.nextDueDate;
    if (!nextClosingDate || !nextDueDate) {
      this.cardPaymentForm.controls['nextClosingDate'].markAsTouched();
      this.cardPaymentForm.controls['nextDueDate'].markAsTouched();
      this.toastService.error('Cargá el próximo cierre y vencimiento de la tarjeta.');
      return;
    }
    if (nextDueDate < nextClosingDate) {
      this.toastService.error('El vencimiento no puede ser anterior al cierre.');
      return;
    }

    // check if there are any rows with missing values, except for the disabled inputs
    const incompleteRow = this.cardTransactionsArray.controls.find((control) => this.isRowIncomplete(control as FormGroup));
    if (incompleteRow) {
      this.toastService.error('Hay filas incompletas. Por favor, completa todos los campos antes de continuar.');
      return;
    }

    const subscriptionProblem = this.subscriptionProblem();
    if (subscriptionProblem) {
      this.toastService.error(subscriptionProblem);
      return;
    }

    // Ninguna cuota se paga por otro monto sin decir qué fue: si queda alguna sin contestar, se pregunta y no se envía.
    const unanswered = this.cardTransactionsArray.controls.find((control) => this.isUnanswered(control));
    if (unanswered) {
      this.onAmountBlur(unanswered);
      return;
    }
    



    const cardTransactions = this.cardTransactionsArray.controls
      .filter(control => control.get('pay')?.value)
      .map(control => ({
        cardTransactionId: parseInt(control.get('cardTransactionId')?.value) || 0,
        installmentNumber: parseInt(control.get('installmentNumber')?.value) || 0,
        date: control.get('date')?.value,
        transactionClassId: parseInt(control.get('transactionClassId')?.value),
        detail: control.get('detail')?.value,
        assetId: parseInt(control.get('assetId')?.value),
        installment: control.get('installment')?.value,
        installmentAmount: parseFloat(control.get('installmentAmount')?.value) || 0,
        valueInPesos: parseFloat(control.get('valueInPesos')?.value) || 0,
        difference: this.differenceFor(control),
        recurringExpenseId: control.get('recurringExpenseId')?.value ?? null,
        recurringMonth: control.get('recurringMonth')?.value ?? null,
        advanceNext: control.get('secondChargeKind')?.value === 'NEXT',
        extra: control.get('secondChargeKind')?.value === 'EXTRA'
      }));


      const cardPaymentRequest = {
        cardId: parseInt(this.cardPaymentForm.get('card')?.value),
        paymentMonth: this.cardPaymentForm.get('paymentMonth')?.value + '-01',
        paymentDate: this.cardPaymentForm.get('date')?.value,
        accountId: parseInt(this.cardPaymentForm.get('account')?.value),
        paymentAsset: this.cardPaymentForm.get('paymentAssets')?.value,
        pesosAmount: this.parseAmount(this.cardPaymentForm.get('pesosPayment')?.value),
        dolarAmount: 0,
        cardExpenses: this.parseAmount(this.cardPaymentForm.get('cardExpenses')?.value),
        cardCreditApplied: this.cardCreditApplied,
        nextClosingDate,
        nextDueDate,
        cardTransactions: cardTransactions,
        recurringOutcomes: this.recurringOutcomes(),
        deferredPurchaseIds: this.cardTransactionsArray.controls
          .filter(control => this.asksIfItComesNext(control) && control.get('purchaseOutcome')?.value === 'NEXT')
          .map(control => parseInt(control.get('cardTransactionId')?.value))
      }

      if (cardPaymentRequest.paymentAsset === 'Pesos+Dolar') {
        cardPaymentRequest.paymentAsset = 'P+D';
      } else if (cardPaymentRequest.paymentAsset === 'Pesos') {
        cardPaymentRequest.paymentAsset = 'P';
      }


         this.isSubmitting = true;
         this.cardTransactionService.createCardPayment(cardPaymentRequest).subscribe({
           next: () => {
             this.isSubmitting = false;
             this.cardPaymentForm.reset();
             this.cardTransactionsArray.clear();
             this.reimbursementsPreview = 0;
             this.cardPendingCredit = null;

             this.toastService.success('Movimiento creado con éxito');
           },
           error: (err) => {
             this.isSubmitting = false;
             const reason = err?.error?.message;
             this.toastService.error(reason ? `Error al registrar el pago de tarjeta: ${reason}` : 'Error al registrar el pago de tarjeta');
           }
         });

  }

  // ── La diferencia entre el valor de la cuota y lo que se paga (plan-repartos-y-descuentos-faltantes.md, Fase 7) ─────────────────────────────

  // Cuota menos lo pagado, en la moneda de la compra, o null si no hay nada que preguntar. Solo se compara en la misma moneda: pagar en pesos una
  // compra en dólares se edita por el tipo de cambio, no por un descuento. Las filas manuales y las que no se pagan no se comparan.
  private differenceOf(control: AbstractControl): { difference: number; symbol: string } | null {
    // En una suscripción no hay nada que explicar: el mes vale lo que se paga.
    if (control.get('isManual')?.value || !control.get('pay')?.value || this.isSubscription(control)) return null;
    if (!(Number(control.get('cardTransactionId')?.value) > 0)) return null;

    let original: unknown;
    let edited: unknown;
    let symbol = '$';
    if (this.selectedPaymentAssets === 'Pesos') {
      if (Number(control.get('assetId')?.value) !== 1) return null;
      original = control.get('originalValueInPesos')?.value;
      edited = control.get('valueInPesos')?.value;
    } else if (this.selectedPaymentAssets === 'Pesos+Dolar') {
      original = control.get('originalInstallmentAmount')?.value;
      edited = control.get('installmentAmount')?.value;
      symbol = Number(control.get('assetId')?.value) === 1 ? '$' : 'US$';
    } else {
      return null;
    }

    // Un monto vacío o en cero es una fila incompleta, no una diferencia.
    const editedAmount = this.parseAmount(edited);
    if (editedAmount <= 0) return null;

    const difference = Math.round((this.parseAmount(original) - editedAmount) * 100) / 100;
    return Math.abs(difference) > differenceThreshold(symbol) ? { difference, symbol } : null;
  }

  // Al salir del monto de una cuota: si quedó distinto de su valor, pregunta qué fue la diferencia (salvo que ya se haya respondido para ese monto).
  onAmountBlur(control: AbstractControl): void {
    const found = this.differenceOf(control);
    if (!found) {
      this.rowDifferences.delete(control);
      return;
    }

    const answered = this.rowDifferences.get(control);
    if (answered && Math.abs(answered.amount - found.difference) <= 0.01) return;

    // El monto cambió: la respuesta anterior era de otra diferencia.
    this.rowDifferences.delete(control);
    this.askingRow = { control, difference: found.difference };

    const installment = String(control.get('installment')?.value ?? '');
    this.differenceDialog?.open({
      detail: control.get('detail')?.value ?? '',
      installmentLabel: installment || undefined,
      difference: found.difference,
      symbol: found.symbol,
      // Corregir el total solo si se paga de más y la compra es de una sola cuota ("1/1").
      allowFixTotal: found.difference < 0 && installment.endsWith('/1'),
      allowRevert: true,
      required: true
    });
  }

  // Una cuota con una diferencia sin respuesta (o con la respuesta de otro monto).
  private isUnanswered(control: AbstractControl): boolean {
    const found = this.differenceOf(control);
    if (!found) return false;
    const answered = this.rowDifferences.get(control);
    return !answered || Math.abs(answered.amount - found.difference) > 0.01;
  }

  onDifferenceChosen(choice: PurchaseDifferenceChoice): void {
    const asking = this.askingRow;
    this.askingRow = null;
    if (!asking) return;

    switch (choice.kind) {
      case 'Revert':
        this.revertRow(asking.control);
        break;
      case 'Later':
        // El diálogo del pago no se puede cerrar sin contestar; si igual pasara, queda sin respuesta y se vuelve a preguntar al enviar.
        this.rowDifferences.delete(asking.control);
        break;
      case 'People':
        this.rowDifferences.set(asking.control, { amount: asking.difference, state: 'People', people: choice.people });
        break;
      default:
        this.rowDifferences.set(asking.control, { amount: asking.difference, state: choice.kind });
        break;
    }
  }

  // "Es un error": la cuota vuelve al valor que tenía.
  private revertRow(control: AbstractControl): void {
    if (this.selectedPaymentAssets === 'Pesos') {
      control.get('valueInPesos')?.setValue(control.get('originalValueInPesos')?.value);
    } else {
      control.get('installmentAmount')?.setValue(control.get('originalInstallmentAmount')?.value);
    }
    this.rowDifferences.delete(control);
    this.refreshCurrencyFormat();
  }

  // Lo que se manda al backend para esa fila: solo una explicación que sigue valiendo para el monto actual.
  private differenceFor(control: AbstractControl): PurchaseDifference | undefined {
    const answered = this.rowDifferences.get(control);
    if (!answered) return undefined;

    const current = this.differenceOf(control);
    if (!current || Math.abs(current.difference - answered.amount) > 0.01) return undefined;

    return answered.state === 'People'
      ? { kind: 'People', people: answered.people }
      : { kind: answered.state };
  }

  // Lo que se muestra debajo del monto de la cuota editada.
  differenceLabel(control: AbstractControl): string | null {
    const answered = this.rowDifferences.get(control);
    if (!answered) return null;

    switch (answered.state) {
      case 'Discount': return 'Descuento del banco';
      case 'People': return answered.people && answered.people.length === 1 ? 'Parte de 1 persona' : `Parte de ${answered.people?.length ?? 0} personas`;
      case 'FixTotal': return 'Corrige el total de la compra';
    }
  }

  onSubmitEmptyMonth(): void {
    if (this.isSubmittingEmptyMonth) return;

    if (this.noExpensesForm.invalid) {
      this.noExpensesForm.markAllAsTouched();
      return;
    }

    const nextClosingDate = this.noExpensesForm.get('nextClosingDate')?.value;
    const nextDueDate = this.noExpensesForm.get('nextDueDate')?.value;

    if (nextDueDate < nextClosingDate) {
      this.toastService.error('El vencimiento no puede ser anterior al cierre.');
      return;
    }

    const request = {
      cardId: parseInt(this.cardPaymentForm.get('card')?.value),
      paymentMonth: this.cardPaymentForm.get('paymentMonth')?.value + '-01',
      nextClosingDate,
      nextDueDate
    };

    this.isSubmittingEmptyMonth = true;
    this.cardTransactionService.registerEmptyMonth(request).subscribe({
      next: () => {
        this.isSubmittingEmptyMonth = false;
        this.cardPaymentForm.reset();
        this.noExpensesForm.reset();
        this.cardTransactionsArray.clear();
        this.hasQueriedResumen = false;
        this.cardPendingCredit = null;

        this.toastService.success('Mes registrado sin gastos');
      },
      error: () => {
        this.isSubmittingEmptyMonth = false;
        this.toastService.error('Error al registrar el mes sin gastos');
      }
    });
  }
}
