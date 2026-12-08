import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TransactionService } from '../services/transaction.service';
import { AccountService } from '../../account/services/account.service';
import { AssetService } from '../../asset/services/asset.service';
import { TransactionClassService } from '../../transactionClass/services/transaction-class.service';
import { TripService } from '../../trips/services/trip.service';
import { Trip } from '../../trips/models/trip.model';
import { SharedExpenseService } from '../../shared-expenses/services/shared-expense.service';
import { SharedExpenseFormData } from '../../shared-expenses/models/shared-expense.model';
import { Observable, Subscription, forkJoin } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { of } from 'rxjs';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { NgIf, NgFor } from '@angular/common';
import { CurrencyInputDirective } from '../../../shared/directives/currency-input.directive';
import { SharedExpenseFormComponent } from '../../shared-expenses/shared-expense-form/shared-expense-form.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';
import { TagPickerComponent } from '../../../shared/components/tag-picker/tag-picker.component';
import { TagService } from '../../tag/services/tag.service';
import { catchError } from 'rxjs/operators';
import { FundCoverageService } from '../../funds/services/fund-coverage.service';
import { FundCoverSelection, noCover } from '../../funds/models/fund-coverage.model';
import { FundCoverFieldsComponent } from '../../funds/fund-cover/fund-cover-fields.component';
import { FundCoverPanelComponent } from '../../funds/fund-cover/fund-cover-panel.component';


@Component({
    selector: 'app-transaction-add',
    templateUrl: './transaction-add.component.html',
    styleUrls: ['./transaction-add.component.css'],
    imports: [LoadingComponent, NgIf, FormsModule, ReactiveFormsModule, NgFor, CurrencyInputDirective, SharedExpenseFormComponent, BackButtonComponent, SubmitButtonComponent, TagPickerComponent, FundCoverFieldsComponent, FundCoverPanelComponent]
})
export class TransactionAddComponent implements OnInit, OnDestroy {
  isLoading: boolean = true;
  isSubmitting: boolean = false;
  transactionForm!: FormGroup;
  selectedMovementType: string = '';
  accounts: any[] = [];
  incomeClasses: any[] = [];
  expenseClasses: any[] = [];
  assets: any[] = [];
  trips: Trip[] = [];

  sharedExpenseActive: boolean = false;
  sharedExpenseData: SharedExpenseFormData | null = null;
  transactionAmountForForm: number = 0;
  sharedExpenseError: string = '';
  selectedTagIds: number[] = [];

  // Con qué fondo se paga el egreso que se está cargando, y el que se guardó pero el fondo no pudo tomar.
  cover: FundCoverSelection = noCover();
  uncovered: { id: number; selection: FundCoverSelection; error: string } | null = null;

  private amountSub?: Subscription;

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private transactionService: TransactionService,
    private accountService: AccountService,
    private assetService: AssetService,
    private transactionClasses: TransactionClassService,
    private sharedExpenseService: SharedExpenseService,
    private tripService: TripService,
    private tagService: TagService,
    private fundCoverageService: FundCoverageService,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    this.transactionForm = this.fb.group({
      movementType: ['', Validators.required],
      date: ['', Validators.required],
      asset: ['', Validators.required],
      amount: ['', Validators.required],
      detail: [''],
      incomeAccount: [''],
      expenseAccount: [''],
      incomeClass: [''],
      expenseClass: [''],
      incomeExchangeAccount: [''],
      expenseExchangeAccount: [''],
      trip: [''],
    });

    this.loadAccounts();
    this.loadAssets();
    this.loadTransactionClasses();
    this.loadTrips();

    // Acciones rápidas de Inicio (sección 5.1 del plan): "Ingreso"/"Egreso" llegan acá con
    // ?type=I|E para no dejar al usuario en un formulario en blanco igual que entrando por el menú.
    const type = this.route.snapshot.queryParamMap.get('type');
    if (type === 'I' || type === 'E') {
      this.transactionForm.patchValue({ movementType: type });
      this.selectedMovementType = type;
    }

    this.amountSub = this.transactionForm.get('amount')?.valueChanges.subscribe(value => {
      this.transactionAmountForForm = this.parseFormAmount(value);
    });
  }

  ngOnDestroy(): void {
    this.amountSub?.unsubscribe();
  }

  loadAccounts() {
    this.accountService.getAccountByTypeName("Moneda").subscribe((data: any) => {
      this.accounts = data;
    });
  }

  loadAssets() {
    this.assetService.getAssetsByTypeName("Moneda").subscribe((data: any) => {
      this.assets = data;
    });
  }

  loadTransactionClasses() {
    this.transactionClasses.getAllTransactionClasses().subscribe((data: any) => {
      this.incomeClasses = data.filter((x: any) => x.incExp === 'I');
      this.expenseClasses = data.filter((x: any) => x.incExp === 'E');
      this.isLoading = false;
    });
  }

  loadTrips() {
    this.tripService.getAllTrips().subscribe((data) => {
      this.trips = data;
    });
  }

  onMovementTypeChange(event: any) {
    this.selectedMovementType = event.target.value;
    if (this.selectedMovementType !== 'E') {
      this.sharedExpenseActive = false;
      this.sharedExpenseData = null;
      this.transactionForm.controls['trip'].setValue('');
    }
  }

  onSharedExpenseToggle(): void {
    if (!this.sharedExpenseActive) {
      this.sharedExpenseData = null;
    }
  }

  onSharedExpenseChange(data: SharedExpenseFormData | null): void {
    this.sharedExpenseData = data;
    this.sharedExpenseError = '';
  }

  // Solo se conoce el monto en dólares de un gasto en dólares.
  get coverEstimateUsd(): number | null {
    const asset = this.assets.find(a => a.id === Number(this.transactionForm.get('asset')?.value));
    return asset?.name === 'Dolar Estadounidense' ? this.transactionAmountForForm : null;
  }

  // Va después del gasto compartido: el fondo paga tu parte.
  private coverExpense(id: number, selection: FundCoverSelection) {
    if (selection.fundId == null) return of(null);
    return this.fundCoverageService.save({ fundId: selection.fundId, targetKind: 'TRANSACTION', targetId: id, amountUsd: selection.amountUsd }).pipe(
      catchError(err => {
        this.uncovered = { id, selection, error: err?.error?.message || 'No se pudo pagar con el fondo.' };
        return of(null);
      })
    );
  }

  private parseFormAmount(value: any): number {
    if (!value) return 0;
    const str = String(value);
    let normalized: string;
    if (str.includes('.') && str.includes(',')) {
      normalized = str.replace(/\./g, '').replace(',', '.');
    } else if (str.includes(',')) {
      normalized = str.replace(',', '.');
    } else {
      normalized = str;
    }
    const n = parseFloat(normalized);
    return isNaN(n) ? 0 : n;
  }

  onSubmit() {
    if (this.isSubmitting) return;

    const formValues = this.transactionForm.value;

    if (formValues.movementType === '') {
      this.transactionForm.controls['movementType'].setErrors({ 'incorrect': true });
      return;
    }

    if (formValues.date === '') {
      this.transactionForm.controls['date'].setErrors({ 'incorrect': true });
      return;
    }

    if (formValues.asset === '') {
      this.transactionForm.controls['asset'].setErrors({ 'incorrect': true });
      return;
    }

    if (formValues.movementType === 'I') {
      if (formValues.incomeAccount === '') {
        this.transactionForm.controls['incomeAccount'].setErrors({ 'incorrect': true });
        return;
      }
      if (formValues.incomeClass === '') {
        this.transactionForm.controls['incomeClass'].setErrors({ 'incorrect': true });
        return;
      }
    }

    if (formValues.movementType === 'E') {
      if (formValues.expenseAccount === '') {
        this.transactionForm.controls['expenseAccount'].setErrors({ 'incorrect': true });
        return;
      }
      if (formValues.expenseClass === '') {
        this.transactionForm.controls['expenseClass'].setErrors({ 'incorrect': true });
        return;
      }
    }

    if (isNaN(formValues.amount) || formValues.amount <= 0) {
      this.transactionForm.controls['amount'].setErrors({ 'incorrect': true });
      return;
    }

    if (this.sharedExpenseActive && formValues.movementType === 'E' && !this.sharedExpenseData) {
      this.sharedExpenseError = 'Debe agregar al menos una persona con monto válido al gasto compartido.';
      return;
    }

    const transactionAdd = {
      incomeAccountId: formValues.movementType === "I" ? parseInt(formValues.incomeAccount) : null,
      expenseAccountId: formValues.movementType === "E" ? parseInt(formValues.expenseAccount) : null,
      assetId: parseInt(formValues.asset),
      date: formValues.date,
      movementType: formValues.movementType,
      transactionClassId: formValues.movementType === 'I'
        ? (formValues.incomeClass ? parseInt(formValues.incomeClass, 10) : null)
        : (formValues.expenseClass ? parseInt(formValues.expenseClass, 10) : null),
      detail: formValues.detail,
      amount: Number(formValues.amount),
      quotePrice: 0,
      tripId: formValues.movementType === 'E' && formValues.trip ? parseInt(formValues.trip, 10) : null
    };

    if (this.transactionForm.invalid) {
      return;
    }

    const createAndLinkSharedExpense = this.sharedExpenseActive
      && formValues.movementType === 'E'
      && this.sharedExpenseData !== null;

    const cover = formValues.movementType === 'E' ? { ...this.cover } : noCover();
    this.uncovered = null;
    this.isSubmitting = true;
    this.transactionService.createTransaction(transactionAdd).pipe(
      switchMap(response => {
        const chores: any[] = [];
        if (createAndLinkSharedExpense && this.sharedExpenseData) {
          chores.push(this.sharedExpenseService.createSharedExpense({
            transactionId: response.id,
            notes: this.sharedExpenseData.notes,
            splits: this.sharedExpenseData.splits
          }));
        }
        this.selectedTagIds.forEach(tagId => chores.push(this.tagService.assignToTransaction(tagId, response.id)));
        const saved: Observable<unknown> = chores.length ? forkJoin(chores) : of(null);
        return saved.pipe(switchMap(() => this.coverExpense(response.id, cover)));
      })
    ).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.transactionForm.reset();
        this.selectedMovementType = '';
        this.sharedExpenseActive = false;
        this.sharedExpenseData = null;
        this.sharedExpenseError = '';
        this.transactionAmountForForm = 0;
        this.selectedTagIds = [];
        this.cover = noCover();
        this.toastService.success('Movimiento creado con éxito');
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg = err?.error?.message || 'Error al guardar el gasto compartido.';
        this.sharedExpenseError = msg;
        this.toastService.error(msg);
      }
    });
  }
}
