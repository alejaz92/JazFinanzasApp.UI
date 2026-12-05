import { Component, OnInit, ViewChild } from '@angular/core';
import { Transaction } from '../models/transaction.model';
import { TransactionService, TransactionListFilters } from '../services/transaction.service';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { NgIf, NgFor, NgClass, DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgxPaginationModule } from 'ngx-pagination';
import { CurrencyFiatFormatPipe } from '../../../shared/pipes/currencyFiatFormat/currency-fiat-format.pipe';
import { MovementTypePipe } from '../../../shared/pipes/movementType/movement-type.pipe';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CardService } from '../../card/services/card.service';
import { Card } from '../../card/models/card.model';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';

@Component({
    selector: 'app-transaction-list',
    templateUrl: './transaction-list.component.html',
    styleUrls: ['./transaction-list.component.css'],
    imports: [LoadingComponent, NgIf, RouterLink, NgFor, NgClass, NgxPaginationModule, DatePipe, CurrencyFiatFormatPipe, MovementTypePipe, ConfirmModalComponent, ReactiveFormsModule, SubmitButtonComponent]
})
export class TransactionListComponent implements OnInit {
  isLoading: boolean = true;
  transactions: Transaction[] = [];
  page: number = 1;
  totalTransactions: number = 0;

  // Drill-down desde un reporte (Fase 13): filtros leídos de la URL y una etiqueta legible para
  // mostrarlos, en vez de resolver el nombre de la categoría/etiqueta con otra consulta.
  activeFilters: TransactionListFilters = {};
  filterLabel: string | null = null;

  @ViewChild('deleteModal') deleteModal!: ConfirmModalComponent;
  private transactionToDelete: Transaction | null = null;

  // Pasar a una tarjeta un gasto que en realidad no se pagó desde la cuenta.
  cards: Card[] = [];
  moveForm: FormGroup;
  expenseToMove: Transaction | null = null;
  moveError: string = '';
  isMoving: boolean = false;

  constructor(
    private transactionService: TransactionService,
    private toastService: ToastService,
    private route: ActivatedRoute,
    private router: Router,
    private cardService: CardService,
    private fb: FormBuilder
  ) {
    this.moveForm = this.fb.group({
      cardId: ['', Validators.required],
      installments: [1, [Validators.required, Validators.min(1)]],
      firstInstallment: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const classId = qp.get('classId');
    const tagId = qp.get('tagId');
    const from = qp.get('from');
    const to = qp.get('to');

    this.activeFilters = {
      classId: classId ? Number(classId) : undefined,
      tagId: tagId ? Number(tagId) : undefined,
      from: from ?? undefined,
      to: to ?? undefined,
    };
    this.filterLabel = qp.get('label');

    this.loadTransactions();
  }

  loadTransactions() {
    this.transactionService.getTransactions(this.page, 20, this.activeFilters)
      .subscribe(response => {

        this.transactions = response.transactions;
        this.totalTransactions = response.totalCount;

        this.isLoading = false;
      });
  }

  onPageChange(page: number) {
    this.page = page;
    this.loadTransactions();


    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  clearFilter(): void {
    this.router.navigate(['/transactions']);
  }

  openMoveModal(transaction: Transaction): void {
    this.expenseToMove = transaction;
    this.moveError = '';
    this.isMoving = false;
    this.moveForm.reset({ cardId: '', installments: 1, firstInstallment: '' });
    if (this.cards.length === 0) {
      this.cardService.getAllCards().subscribe(cards => this.cards = cards);
    }
  }

  // Por defecto, el próximo resumen sin pagar de la tarjeta (ahí viene una compra que todavía no se cobró); sin ese dato, el mes
  // siguiente al del gasto. Se puede cambiar.
  onMoveCardChange(): void {
    const card = this.cards.find(c => c.id === Number(this.moveForm.get('cardId')?.value));
    let month = card?.nextStatementMonth?.substring(0, 7);
    if (!month && this.expenseToMove) {
      const date = new Date(this.expenseToMove.date);
      const next = new Date(date.getFullYear(), date.getMonth() + 1, 1);
      month = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
    }
    this.moveForm.get('firstInstallment')?.setValue(month ?? '');
  }

  closeMoveModal(): void {
    this.expenseToMove = null;
    this.moveError = '';
    this.isMoving = false;
  }

  confirmMove(): void {
    if (!this.expenseToMove || this.moveForm.invalid || this.isMoving) return;

    this.isMoving = true;
    this.transactionService.moveToCard(this.expenseToMove.id, {
      cardId: Number(this.moveForm.get('cardId')?.value),
      installments: Number(this.moveForm.get('installments')?.value),
      firstInstallment: `${this.moveForm.get('firstInstallment')?.value}-01`
    }).subscribe({
      next: () => {
        this.closeMoveModal();
        this.loadTransactions();
        this.toastService.success('El gasto pasó a la tarjeta');
      },
      error: (err) => {
        this.isMoving = false;
        this.moveError = err?.error?.message || 'No se pudo pasar el gasto a la tarjeta.';
      }
    });
  }

  onDeleteTransaction(transaction: Transaction) {
    this.transactionToDelete = transaction;
    this.deleteModal.open();
  }

  onDeleteConfirmed(): void {
    if (!this.transactionToDelete) return;

    this.transactionService.deleteTransaction(this.transactionToDelete.id)
      .subscribe({
        next: () => {
          this.toastService.success('Movimiento eliminado correctamente');
          this.loadTransactions();
        },
        error: () => {
          this.toastService.error('Error al eliminar el movimiento');
        }
      });

    this.transactionToDelete = null;
  }
}
