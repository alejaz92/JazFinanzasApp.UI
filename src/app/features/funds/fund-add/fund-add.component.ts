import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { FundAddRequest } from '../models/fund-add-request.model';
import { FundService } from '../services/fund.service';
import { FundFormComponent } from '../fund-form/fund-form.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';

@Component({
    selector: 'app-fund-add',
    templateUrl: './fund-add.component.html',
    styleUrls: ['./fund-add.component.css'],
    imports: [BackButtonComponent, FundFormComponent]
})
export class FundAddComponent {
  model: FundAddRequest = { name: '', purpose: 'OTHER', horizon: 'MEDIUM', capKind: 'NONE', capValue: null, capBehavior: 'KEEP_RECEIVING',
    splitRuleKind: 'NONE', splitRuleValue: null, extraordinaryPct: null };
  isSubmitting = false;

  constructor(
    private fundService: FundService,
    private router: Router,
    private toastService: ToastService
  ) { }

  onFormSubmit() {
    if (this.isSubmitting) return;
    if (!this.model.name.trim()) {
      this.toastService.error('El fondo necesita un nombre.');
      return;
    }
    this.isSubmitting = true;

    this.fundService.addFund(this.model).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.toastService.success('Fondo creado correctamente');
        this.router.navigate(['/management/fund']);
      },
      error: (error) => {
        this.isSubmitting = false;
        this.toastService.error(error?.error?.message || 'Error al crear el fondo');
      }
    });
  }
}
