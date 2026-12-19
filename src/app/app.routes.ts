import { Routes } from '@angular/router';
import { AuthGuard } from './features/auth/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home/home.component').then(m => m.HomeComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'management/card',
    loadComponent: () => import('./features/card/card-list/card-list.component').then(m => m.CardListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/card/add',
    loadComponent: () => import('./features/card/card-add/card-add.component').then(m => m.CardAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/card/:id',
    loadComponent: () => import('./features/card/card-edit/card-edit.component').then(m => m.CardEditComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/account',
    loadComponent: () => import('./features/account/account-list/account-list.component').then(m => m.AccountListComponent)
  },
  {
    path: 'management/account/add',
    loadComponent: () => import('./features/account/account-add/account-add.component').then(m => m.AccountAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/account/:id',
    loadComponent: () => import('./features/account/account-edit/account-edit.component').then(m => m.AccountEditComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/fund',
    loadComponent: () => import('./features/funds/fund-list/fund-list.component').then(m => m.FundListComponent)
  },
  {
    path: 'management/fund/add',
    loadComponent: () => import('./features/funds/fund-add/fund-add.component').then(m => m.FundAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'funds',
    loadComponent: () => import('./features/funds/funds-overview/funds-overview.component').then(m => m.FundsOverviewComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'funds/:id',
    loadComponent: () => import('./features/funds/funds-detail/funds-detail.component').then(m => m.FundsDetailComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/fund/allocation',
    loadComponent: () => import('./features/funds/fund-allocation/fund-allocation.component').then(m => m.FundAllocationComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/fund/allocation/settings',
    loadComponent: () => import('./features/funds/fund-allocation-settings/fund-allocation-settings.component').then(m => m.FundAllocationSettingsComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/fund/organize',
    loadComponent: () => import('./features/funds/fund-organize/fund-organize.component').then(m => m.FundOrganizeComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/fund/:id',
    loadComponent: () => import('./features/funds/fund-edit/fund-edit.component').then(m => m.FundEditComponent),
    canActivate: [AuthGuard]
  },
  // Addresses from before "carteras" became "fondos".
  { path: 'management/portfolio', redirectTo: 'management/fund', pathMatch: 'full' },
  { path: 'management/portfolio/add', redirectTo: 'management/fund/add', pathMatch: 'full' },
  { path: 'management/portfolio/:id', redirectTo: 'management/fund/:id', pathMatch: 'full' },
  { path: 'portfolioExchange', redirectTo: 'fundTransfer', pathMatch: 'full' },
  { path: 'portfolioExchange/add', redirectTo: 'fundTransfer/add', pathMatch: 'full' },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent)
  },
  {
    path: 'change-password',
    loadComponent: () => import('./features/user/change-password/change-password.component').then(m => m.ChangePasswordComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'profile',
    loadComponent: () => import('./features/user/profile/profile.component').then(m => m.ProfileComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'home',
    redirectTo: ''
  },
  {
    path: 'management/account/asset-type/:id',
    loadComponent: () => import('./features/account/account-assettype/account-assetType.component').then(m => m.AccountAssetTypeComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/transactionClass',
    loadComponent: () => import('./features/transactionClass/transaction-class-list/transaction-class-list.component').then(m => m.TransactionClassListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/transactionClass/add',
    loadComponent: () => import('./features/transactionClass/transaction-class-add/transaction-class-add.component').then(m => m.TransactionClassAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/transactionClass/:id',
    loadComponent: () => import('./features/transactionClass/transaction-class-edit/transaction-class-edit.component').then(m => m.TransactionClassEditComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/tag',
    loadComponent: () => import('./features/tag/tag-list/tag-list.component').then(m => m.TagListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/tag/add',
    loadComponent: () => import('./features/tag/tag-add/tag-add.component').then(m => m.TagAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/tag/:id',
    loadComponent: () => import('./features/tag/tag-edit/tag-edit.component').then(m => m.TagEditComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/assets',
    loadComponent: () => import('./features/asset/asset-management/asset-management.component').then(m => m.AssetManagementComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'transactions',
    loadComponent: () => import('./features/transaction/transaction-list/transaction-list.component').then(m => m.TransactionListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'transactions/add',
    loadComponent: () => import('./features/transaction/transaction-add/transaction-add.component').then(m => m.TransactionAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'transactions/:id',
    loadComponent: () => import('./features/transaction/transaction-edit/transaction-edit.component').then(m => m.TransactionEditComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'transactions/refund/:id',
    loadComponent: () => import('./features/transaction/transaction-refund/transaction-refund.component').then(m => m.TransactionRefundComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'recurring-expenses',
    loadComponent: () => import('./features/recurring-expenses/recurring-expense-list/recurring-expense-list.component').then(m => m.RecurringExpenseListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'recurring-expenses/add',
    loadComponent: () => import('./features/recurring-expenses/recurring-expense-form/recurring-expense-form.component').then(m => m.RecurringExpenseFormComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'recurring-expenses/:id',
    loadComponent: () => import('./features/recurring-expenses/recurring-expense-detail/recurring-expense-detail.component').then(m => m.RecurringExpenseDetailComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'recurring-expenses/:id/edit',
    loadComponent: () => import('./features/recurring-expenses/recurring-expense-form/recurring-expense-form.component').then(m => m.RecurringExpenseFormComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'cardTransactions',
    loadComponent: () => import('./features/cardTransactions/card-transactions-list/card-transactions-list.component').then(m => m.CardTransactionsListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'cardTransactions/add',
    loadComponent: () => import('./features/cardTransactions/card-transactions-add/card-transactions-add.component').then(m => m.CardTransactionsAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'cardTransactions/pay',
    loadComponent: () => import('./features/cardTransactions/card-transactions-pay/card-transactions-pay.component').then(m => m.CardTransactionsPayComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'cardTransactions/mismatches',
    loadComponent: () => import('./features/cardTransactions/card-transactions-mismatches/card-transactions-mismatches.component').then(m => m.CardTransactionsMismatchesComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'cryptoTransactions',
    loadComponent: () => import('./features/cryptoTransaction/crypto-transaction-list/crypto-transaction-list.component').then(m => m.CryptoTransactionListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'cryptoTransactions/add',
    loadComponent: () => import('./features/cryptoTransaction/crypto-transaction-add/crypto-transaction-add.component').then(m => m.CryptoTransactionAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'stockTransactions',
    loadComponent: () => import('./features/stockTransactions/stock-transaction-list/stock-transaction-list.component').then(m => m.StockTransactionListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'stockTransactions/add',
    loadComponent: () => import('./features/stockTransactions/stock-transaction-add/stock-transaction-add.component').then(m => m.StockTransactionAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'stockTransactions/splits',
    loadComponent: () => import('./features/stockTransactions/split-event/split-event.component').then(m => m.SplitEventComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'stockTransactions/bond-collections',
    loadComponent: () => import('./features/bondCollections/bond-collections/bond-collections.component').then(m => m.BondCollectionsComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'currencyExchange',
    loadComponent: () => import('./features/CurrencyExchange/currency-exchange-list/currency-exchange-list.component').then(m => m.CurrencyExchangeListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'currencyExchange/add',
    loadComponent: () => import('./features/CurrencyExchange/currency-exchange-add/currency-exchange-add.component').then(m => m.CurrencyExchangeAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'exchange',
    loadComponent: () => import('./features/exchange/exchange-list/exchange-list.component').then(m => m.ExchangeListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'exchange/add',
    loadComponent: () => import('./features/exchange/exchange-add/exchange-add.component').then(m => m.ExchangeAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'fundTransfer',
    loadComponent: () => import('./features/fundTransfer/fund-transfer-list/fund-transfer-list.component').then(m => m.FundTransferListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'fundTransfer/add',
    loadComponent: () => import('./features/fundTransfer/fund-transfer-add/fund-transfer-add.component').then(m => m.FundTransferAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'report',
    loadChildren: () => import('./features/report/report.routes').then(m => m.reportRoutes),
    canActivate: [AuthGuard]
  },
  {
    // plan-devoluciones-llm, Fase 11. Todavía sin entrada de menú (llega en la Fase 12): se entra por la URL.
    // ?review=<id> abre una devolución puntual (lo usa "Leer completa" de la tarjeta de Inicio).
    path: 'assistant',
    loadComponent: () => import('./features/assistant/assistant/assistant.component').then(m => m.AssistantComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'resetPassword',
    loadComponent: () => import('./features/user/reset-password/reset-password.component').then(m => m.ResetPasswordComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/people',
    loadComponent: () => import('./features/people/people-list/people-list.component').then(m => m.PeopleListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/people/add',
    loadComponent: () => import('./features/people/people-add/people-add.component').then(m => m.PeopleAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/people/:id',
    loadComponent: () => import('./features/people/people-edit/people-edit.component').then(m => m.PeopleEditComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/trips',
    loadComponent: () => import('./features/trips/trip-list/trip-list.component').then(m => m.TripListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/trips/add',
    loadComponent: () => import('./features/trips/trip-add/trip-add.component').then(m => m.TripAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/trips/:id',
    loadComponent: () => import('./features/trips/trip-edit/trip-edit.component').then(m => m.TripEditComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'management/trips/:id/detail',
    loadComponent: () => import('./features/trips/trip-detail/trip-detail.component').then(m => m.TripDetailComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'shared-expenses',
    loadComponent: () => import('./features/shared-expenses/shared-expense-dashboard/shared-expense-dashboard.component').then(m => m.SharedExpenseDashboardComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'shared-events',
    loadComponent: () => import('./features/shared-events/shared-events-list/shared-events-list.component').then(m => m.SharedEventsListComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'shared-events/add',
    loadComponent: () => import('./features/shared-events/shared-event-add/shared-event-add.component').then(m => m.SharedEventAddComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'shared-events/import',
    loadComponent: () => import('./features/shared-events/import/shared-event-import-wizard/shared-event-import-wizard.component').then(m => m.SharedEventImportWizardComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'shared-events/:id',
    loadComponent: () => import('./features/shared-events/shared-event-detail/shared-event-detail.component').then(m => m.SharedEventDetailComponent),
    canActivate: [AuthGuard]
  },
  {
    path: '**',
    redirectTo: ''
  },
];
