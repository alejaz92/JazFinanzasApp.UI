import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TransactionService } from '../services/transaction.service';
import { Subscription } from 'rxjs';
import { Transaction } from '../models/transaction.model';
import { FormGroup, FormsModule } from '@angular/forms';
import { AssetService } from '../../asset/services/asset.service';
import { AccountService } from '../../account/services/account.service';
import { TransactionClassService } from '../../transactionClass/services/transaction-class.service';
import { TripService } from '../../trips/services/trip.service';
import { Trip } from '../../trips/models/trip.model';
import { SharedExpenseService } from '../../shared-expenses/services/shared-expense.service';
import { SharedExpenseDetail, SharedExpenseFormData } from '../../shared-expenses/models/shared-expense.model';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { NgIf, NgFor, DecimalPipe, DatePipe } from '@angular/common';
import { CurrencyInputDirective } from '../../../shared/directives/currency-input.directive';
import { SharedExpenseFormComponent } from '../../shared-expenses/shared-expense-form/shared-expense-form.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';
import { TagPickerComponent } from '../../../shared/components/tag-picker/tag-picker.component';
import { TagService } from '../../tag/services/tag.service';
import { forkJoin, of } from 'rxjs';
import { FundCoverPanelComponent } from '../../funds/fund-cover/fund-cover-panel.component';
import { switchMap } from 'rxjs/operators';

@Component({
    selector: 'app-transaction-edit',
    templateUrl: './transaction-edit.component.html',
    styleUrls: ['./transaction-edit.component.css'],
    imports: [LoadingComponent, NgIf, FormsModule, NgFor, CurrencyInputDirective, SharedExpenseFormComponent, DecimalPipe, DatePipe, BackButtonComponent, ConfirmModalComponent, SubmitButtonComponent, TagPickerComponent, FundCoverPanelComponent]
})
export class TransactionEditComponent implements OnInit, OnDestroy {
  transactionForm!: FormGroup;
  isSubmitting: boolean = false;
  id: string | null = null;
  assets: any[] = [];
  accounts: any[] = [];
  transactionClasses: any[] = [];
  trips: Trip[] = [];
  paramsSubcription?: Subscription;
  editTransactionSubscription?: Subscription;
  transaction?: Transaction;
  isLoading: boolean = true;

  sharedExpense: SharedExpenseDetail | null = null;
  sharedExpenseLoaded: boolean = false;
  showAddSharedExpenseForm: boolean = false;
  pendingSharedExpenseData: SharedExpenseFormData | null = null;
  sharedExpenseError: string = '';
  sharedExpenseSaving: boolean = false;

  selectedTagIds: number[] = [];
  private originalTagIds: number[] = [];

  @ViewChild('deleteSharedExpenseModal') deleteSharedExpenseModal!: ConfirmModalComponent;

  readonly splitStatusLabel: { [key: number]: string } = {
    0: 'Pendiente',
    1: 'Pago parcial',
    2: 'Pagado'
  };

  readonly splitStatusClass: { [key: number]: string } = {
    0: 'badge bg-warning text-dark',
    1: 'badge bg-info text-dark',
    2: 'badge bg-success'
  };

  constructor(
    private route: ActivatedRoute,
    private transactionService: TransactionService,
    private assetsService: AssetService,
    private accountService: AccountService,
    private transactionClassService: TransactionClassService,
    private sharedExpenseService: SharedExpenseService,
    private tripService: TripService,
    private tagService: TagService,
    private router: Router,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    this.loadAssets();
    this.loadAccounts();
    this.loadTrips();

    this.paramsSubcription = this.route.paramMap.subscribe({
      next: (params) => {
        this.id = params.get('id');
        if (this.id) {
          this.transactionService.getTransactionById(Number(this.id)).subscribe({
            next: (response) => {
              this.transaction = response;

              if (this.transaction?.movementType === 'I') {
                this.transaction.movementType = 'Ingreso';
              } else if (this.transaction) {
                this.transaction.movementType = 'Egreso';
              }

              this.loadTransactionClasses();
              this.transaction.amount = Math.abs(this.transaction.amount);

              if (this.transaction.movementType === 'Egreso') {
                this.loadSharedExpense();
              } else {
                this.sharedExpenseLoaded = true;
              }

              this.loadTags();

              this.isLoading = false;
            },
            error: () => {
              this.isLoading = false;
            }
          });
        }
      }
    });
  }

  loadAssets() {
    this.assetsService.getAssetsByTypeName("Moneda").subscribe((data: any) => {
      this.assets = data;
    });
  }

  loadAccounts() {
    this.accountService.getAccountByTypeName("Moneda").subscribe((data: any) => {
      this.accounts = data;
    });
  }

  loadTrips() {
    this.tripService.getAllTrips().subscribe((data) => {
      this.trips = data;
    });
  }

  loadTransactionClasses() {
    this.transactionClassService.getAllTransactionClasses().subscribe((data: any) => {
      if (this.transaction?.movementType === 'Ingreso') {
        this.transactionClasses = data.filter((x: any) => x.incExp === 'I');
      } else {
        this.transactionClasses = data.filter((x: any) => x.incExp === 'E');
      }
    });
  }

  loadTags(): void {
    if (!this.id) return;
    this.tagService.getTagsForTransaction(Number(this.id)).subscribe((data) => {
      this.selectedTagIds = data.map((t) => t.id);
      this.originalTagIds = [...this.selectedTagIds];
    });
  }

  loadSharedExpense(): void {
    if (!this.id) return;
    this.sharedExpenseService.getByTransactionId(Number(this.id)).subscribe({
      next: (data) => {
        this.sharedExpense = data;
        this.sharedExpenseLoaded = true;
      },
      error: (err) => {
        if (err.status === 404) {
          this.sharedExpense = null;
        }
        this.sharedExpenseLoaded = true;
      }
    });
  }

  get numericId(): number {
    return Number(this.id);
  }

  // Una cuota de tarjeta se paga con un fondo desde la compra.
  get canBeCovered(): boolean {
    return this.transaction?.movementType === 'Egreso' && !this.transaction.detail?.startsWith('(Tarjeta |');
  }

  get transactionAmountForForm(): number {
    return this.transaction?.amount ?? 0;
  }

  onPendingSharedExpenseChange(data: SharedExpenseFormData | null): void {
    this.pendingSharedExpenseData = data;
    this.sharedExpenseError = '';
  }

  saveSharedExpense(): void {
    if (!this.pendingSharedExpenseData || !this.id) return;

    this.sharedExpenseSaving = true;
    this.sharedExpenseError = '';

    this.sharedExpenseService.createSharedExpense({
      transactionId: Number(this.id),
      notes: this.pendingSharedExpenseData.notes,
      splits: this.pendingSharedExpenseData.splits
    }).subscribe({
      next: (data) => {
        this.sharedExpense = data;
        this.showAddSharedExpenseForm = false;
        this.pendingSharedExpenseData = null;
        this.sharedExpenseSaving = false;
      },
      error: (err) => {
        this.sharedExpenseError = err?.error?.message || 'Error al guardar el gasto compartido.';
        this.sharedExpenseSaving = false;
      }
    });
  }

  onDeleteSharedExpense(): void {
    if (!this.sharedExpense) return;
    this.deleteSharedExpenseModal.open();
  }

  deleteSharedExpense(): void {
    if (!this.sharedExpense) return;

    this.sharedExpenseService.deleteSharedExpense(this.sharedExpense.id).subscribe({
      next: () => {
        this.sharedExpense = null;
        this.showAddSharedExpenseForm = false;
        this.toastService.success('Gasto compartido eliminado correctamente');
      },
      error: (err) => {
        this.toastService.error(err?.error?.message || 'Error al eliminar el gasto compartido.');
      }
    });
  }

  onFormSubmit(): void {
    if (this.isSubmitting) return;

    const formValues = this.transaction;

    if (!formValues) return;

    if (isNaN(formValues.amount) || formValues.amount <= 0) {
      this.toastService.error('El monto no es valido');
      return;
    }

    if (this.id && this.transaction) {
      this.isSubmitting = true;
      const transactionId = Number(this.id);
      this.editTransactionSubscription = this.transactionService.updateTransaction(transactionId, this.transaction).pipe(
        switchMap(() => {
          const added = this.selectedTagIds.filter((id) => !this.originalTagIds.includes(id));
          const removed = this.originalTagIds.filter((id) => !this.selectedTagIds.includes(id));
          const chores = [
            ...added.map((tagId) => this.tagService.assignToTransaction(tagId, transactionId)),
            ...removed.map((tagId) => this.tagService.unassignFromTransaction(tagId, transactionId))
          ];
          return chores.length ? forkJoin(chores) : of(null);
        })
      ).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.toastService.success('Movimiento actualizado correctamente');
          this.router.navigateByUrl('/transactions');
        },
        error: () => {
          this.isSubmitting = false;
          this.toastService.error('Error al actualizar el movimiento');
        }
      });
    }
  }

  ngOnDestroy(): void {
    this.paramsSubcription?.unsubscribe();
    this.editTransactionSubscription?.unsubscribe();
  }

  updateDate(newDate: string) {
    if (this.transaction) {
      this.transaction.date = new Date(newDate);
    }
  }
}
