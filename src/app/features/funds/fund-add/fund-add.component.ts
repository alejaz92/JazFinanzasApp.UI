import { Component, OnDestroy } from '@angular/core';
import { FundAddRequest } from '../models/fund-add-request.model';
import { FundService } from '../services/fund.service';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';

@Component({
    selector: 'app-fund-add',
    templateUrl: './fund-add.component.html',
    styleUrls: ['./fund-add.component.css'],
    imports: [FormsModule, BackButtonComponent, SubmitButtonComponent]
})
export class FundAddComponent implements OnDestroy {

  model: FundAddRequest;
  isSubmitting = false;
  private addFundsubscription?: any;

  constructor(
    private fundService: FundService,
    private router: Router,
    private toastService: ToastService
  ) {
    this.model = {
      name: ''
    };
  }

  onFormSubmit() {
    if (this.isSubmitting) return;
    this.isSubmitting = true;

    this.addFundsubscription = this.fundService.addFund(this.model)
      .subscribe({
        next: (response) => {
          this.isSubmitting = false;
          this.toastService.success('Fondo creado correctamente');
          this.router.navigate(['/management/fund']);
        },
        error: (error) => {
          this.isSubmitting = false;
          this.toastService.error('Error al crear el fondo');
        }
      })
  }
  ngOnDestroy(): void {
    this.addFundsubscription?.unsubscribe();
  }

}
