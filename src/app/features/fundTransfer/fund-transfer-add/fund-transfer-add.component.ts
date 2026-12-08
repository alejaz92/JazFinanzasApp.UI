import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FundTransferService } from '../services/fund-transfer.service';
import { AccountService } from '../../account/services/account.service';
import { AssetService } from '../../asset/services/asset.service';
import { FundService } from '../../funds/services/fund.service';
import { NgIf, NgFor } from '@angular/common';
import { InvestmentInputDirective } from '../../../shared/directives/investment-input.directive';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';

@Component({
    selector: 'app-fund-transfer-add',
    templateUrl: './fund-transfer-add.component.html',
    styleUrls: ['./fund-transfer-add.component.css'],
    imports: [NgIf, FormsModule, ReactiveFormsModule, NgFor, InvestmentInputDirective, BackButtonComponent, SubmitButtonComponent]
})
export class FundTransferAddComponent implements  OnInit {
  fundTransferForm: any;
  accounts: any[] = [];
  assets: any[] = [];
  assetTypes: any[] = [];
  funds: any[] = [];
  formattedAmount: string = '';
  selectedAssetType: string = '';
  isSubmitting = false;

  constructor(
    private fb: FormBuilder,
    private fundTransferService: FundTransferService,
    private accountService: AccountService,
    private assetService: AssetService,
    private fundService: FundService,
    private toastService: ToastService
  ) { }
  
  ngOnInit(): void {
    this.fundTransferForm = this.fb.group({
      date: ['', Validators.required],
      assetType: ['', Validators.required],
      account: ['', Validators.required],
      asset: ['', Validators.required],
      amount: ['', Validators.required],
      expenseFund: ['', Validators.required],
      incomeFund: ['', Validators.required]
    });

   
    this.loadAssetTypes();
    this.loadFunds();

  }

  loadAccounts() {

    this.accountService.getAccountByTypeId(Number(this.selectedAssetType)).subscribe((data: any) => {
      this.accounts = data;
    });
  }

  loadAssetTypes() {
    this.assetService.getAssetTypes().subscribe((data: any) => {
      
      this.assetTypes = data;
    });
  }

  loadFunds() {
    this.fundService.getAllFunds().subscribe((data: any) => {
      this.funds = data;
    });
  }

  loadAssets() {
    const selectedAssetType = this.fundTransferForm.get('assetType').value;
    this.assetService.getAssignedAssets(Number(this.selectedAssetType)).subscribe((data: any) => {
      this.assets = data;
    });
  }

  onAssetTypeChange(event: any) {
    //console.log(event.target.value);
    this.selectedAssetType = event.target.value;
    this.loadAssets();
    this.loadAccounts();
  }


  onSubmit() {
    if (this.isSubmitting) return;

    if (this.fundTransferForm.valid) {
      const fundTransfer = {
        date: this.fundTransferForm.get('date').value,
        accountId: this.fundTransferForm.get('account').value,
        assetId: this.fundTransferForm.get('asset').value,
        amount: this.fundTransferForm.get('amount').value,
        expenseFundId: this.fundTransferForm.get('expenseFund').value,
        incomeFundId: this.fundTransferForm.get('incomeFund').value
      };

      this.isSubmitting = true;
      this.fundTransferService.createCurrencyExchange(fundTransfer).subscribe(
        (response) => {
          this.isSubmitting = false;
          this.toastService.success('Intercambio creado exitosamente');
          this.fundTransferForm.reset();
        },
        (error) => {
          this.isSubmitting = false;
          this.toastService.error('Error al crear el intercambio');
        }
      );
    } else {
      this.toastService.error('Por favor, completa todos los campos requeridos.');
    }
  }
}
