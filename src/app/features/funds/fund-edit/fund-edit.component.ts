import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIf } from '@angular/common';
import { Subscription } from 'rxjs';
import { FundService } from '../services/fund.service';
import { Fund } from '../models/fund.model';
import { FundAddRequest } from '../models/fund-add-request.model';
import { FundFormComponent } from '../fund-form/fund-form.component';
import { LoadingComponent } from '../../../core/components/loading/loading.component';
import { ToastService } from '../../../core/services/toast.service';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';

@Component({
    selector: 'app-fund-edit',
    templateUrl: './fund-edit.component.html',
    styleUrls: ['./fund-edit.component.css'],
    imports: [LoadingComponent, NgIf, BackButtonComponent, FundFormComponent]
})
export class FundEditComponent implements OnInit, OnDestroy {
  isLoading: boolean = true;
  isSubmitting: boolean = false;
  fund?: Fund;
  model?: FundAddRequest;
  private paramsSubscription?: Subscription;

  constructor(
    private router: Router,
    private fundService: FundService,
    private route: ActivatedRoute,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    this.paramsSubscription = this.route.paramMap.subscribe((params) => {
      this.fundService.getFundById(Number(params.get('id'))).subscribe({
        next: (fund) => {
          this.fund = fund;
          this.model = { name: fund.name, purpose: fund.purpose, horizon: fund.horizon, capKind: fund.capKind, capValue: fund.capValue, capBehavior: fund.capBehavior,
            splitRuleKind: fund.splitRuleKind ?? 'NONE', splitRuleValue: fund.splitRuleValue ?? null, extraordinaryPct: fund.extraordinaryPct ?? null };
          this.isLoading = false;
        },
        error: () => {
          this.isLoading = false;
        }
      });
    });
  }

  onFormSubmit(): void {
    if (this.isSubmitting || !this.fund || !this.model) return;
    if (!this.model.name.trim()) {
      this.toastService.error('El fondo necesita un nombre.');
      return;
    }

    const request: FundAddRequest = this.fund.isDefault ? { name: this.model.name } : this.model;

    this.isSubmitting = true;
    this.fundService.updateFund(this.fund.id, request).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.toastService.success('Fondo actualizado correctamente');
        this.router.navigateByUrl('/management/fund');
      },
      error: (error) => {
        this.isSubmitting = false;
        this.toastService.error(error?.error?.message || 'Error al actualizar el fondo');
      }
    });
  }

  ngOnDestroy(): void {
    this.paramsSubscription?.unsubscribe();
  }
}
