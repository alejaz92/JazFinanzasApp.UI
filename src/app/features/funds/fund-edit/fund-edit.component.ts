import { Component, OnDestroy, OnInit } from '@angular/core';
import { FundAddRequest } from '../models/fund-add-request.model';
import { ActivatedRoute, Router } from '@angular/router';
import { FundService } from '../services/fund.service';
import { Subscription } from 'rxjs';
import { Fund } from '../models/fund.model';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { SubmitButtonComponent } from '../../../shared/components/submit-button/submit-button.component';

@Component({
    selector: 'app-fund-edit',
    templateUrl: './fund-edit.component.html',
    styleUrls: ['./fund-edit.component.css'],
    imports: [LoadingComponent, NgIf, FormsModule, BackButtonComponent, SubmitButtonComponent]
})
export class FundEditComponent implements OnInit, OnDestroy {
  isLoading: boolean = true;
  isSubmitting: boolean = false;
  id: string | null = null;
  paramsSubscription?: Subscription;
  editFundSubscription?: Subscription;
  fund?: Fund;

  constructor(
    private router: Router,
    private fundService: FundService,
    private route: ActivatedRoute,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
      this.paramsSubscription = this.route.paramMap.subscribe({
        next: (params) => {
          this.id = params.get('id');

          if (this.id) {
            // Get data from server

            this.fundService.getFundById(Number(this.id)).subscribe({
              next: (response) => {
                this.fund = response;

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


    onFormSubmit(): void {
      if (this.isSubmitting) return;

      const accountUpdateRequest: FundAddRequest = {
        name: this.fund?.name ?? ''
      };

      if (this.id) {
        this.isSubmitting = true;
        this.editFundSubscription = this.fundService.updateFund(Number(this.id),
        accountUpdateRequest).subscribe({
          next: (response) => {
            this.isSubmitting = false;
            this.toastService.success('Fondo actualizado correctamente');
            this.router.navigateByUrl('/management/fund');
          },
          error: () => {
            this.isSubmitting = false;
            this.toastService.error('Error al actualizar el fondo');
          }
        });
      }
    }


    ngOnDestroy(): void {
      this.paramsSubscription?.unsubscribe();
      this.editFundSubscription?.unsubscribe();
    }

}
