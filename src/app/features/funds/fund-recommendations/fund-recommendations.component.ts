import { Component, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FundRecommendationService } from '../services/fund-recommendation.service';
import { FundRecommendation, FundRecommendationOption, FundRecommendations } from '../models/fund-recommendation.model';
import { claudeUnavailableText } from '../utils/claude-unavailable.util';
import { FundSummary } from '../models/fund-summary.model';

export interface FundRecommendationBlock {
    fundId: number;
    fundName: string;
    // La última que salió bien.
    current: FundRecommendation | null;
    // El pedido más nuevo, si todavía no salió o falló.
    latestUnfinished: FundRecommendation | null;
    past: FundRecommendation[];
}

export const POLL_MS = 10_000;

// Las recomendaciones de inversión de la pantalla "Fondos" (plan-carteras-como-fondos, Flujo 5).
@Component({
    selector: 'app-fund-recommendations',
    templateUrl: './fund-recommendations.component.html',
    imports: [NgIf, NgFor, NgTemplateOutlet, DatePipe, DecimalPipe, FormsModule]
})
export class FundRecommendationsComponent implements OnInit, OnDestroy {
  private readonly service = inject(FundRecommendationService);

  @Input({ required: true }) funds: FundSummary[] = [];

  data: FundRecommendations | null = null;
  blocks: FundRecommendationBlock[] = [];
  failed = false;
  error = '';
  asking: number | null = null;
  // Comentarios escritos y todavía sin guardar, por recomendación.
  comments: Record<number, string> = {};

  private poll?: ReturnType<typeof setTimeout>;

  // D13: sin saldo o con el tope del mes agotado no se puede pedir; el mismo texto que usa el reparto.
  get unavailableText(): string | null {
    return claudeUnavailableText(this.data?.unavailable);
  }

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    clearTimeout(this.poll);
  }

  load(): void {
    clearTimeout(this.poll);
    this.service.get().subscribe({
      next: data => {
        this.failed = false;
        this.data = data;
        this.blocks = this.build(data.items);
        for (const r of data.items) this.comments[r.id] ??= r.comment ?? '';
        if (data.items.some(r => r.status === 'PENDING' && !r.queued)) {
          this.poll = setTimeout(() => this.load(), POLL_MS);
        }
      },
      error: () => this.failed = true
    });
  }

  isRunning(block: FundRecommendationBlock): boolean {
    return block.latestUnfinished?.status === 'PENDING' && !block.latestUnfinished.queued;
  }

  ask(fundId: number): void {
    this.error = '';
    this.asking = fundId;
    this.service.request(fundId).subscribe({
      next: () => {
        this.asking = null;
        this.load();
      },
      error: e => {
        this.asking = null;
        this.error = e?.error?.message ?? 'No se pudo pedir la recomendación.';
      }
    });
  }

  rate(recommendation: FundRecommendation, rating: number): void {
    // Tocar la misma calificación la saca.
    this.saveFeedback(recommendation, recommendation.rating === rating ? null : rating);
  }

  saveFeedback(recommendation: FundRecommendation, rating: number | null = recommendation.rating): void {
    this.error = '';
    const comment = this.comments[recommendation.id]?.trim() || null;
    this.service.setFeedback(recommendation.id, rating, comment).subscribe({
      next: () => {
        recommendation.rating = rating;
        recommendation.comment = comment;
      },
      error: () => this.error = 'No se pudo guardar la calificación.'
    });
  }

  toggleFollowed(recommendation: FundRecommendation, option: FundRecommendationOption, followed: boolean): void {
    this.error = '';
    this.service.setFollowed(recommendation.id, option.id, followed).subscribe({
      next: () => option.followedAt = followed ? new Date().toISOString() : null,
      error: () => {
        this.error = 'No se pudo guardar.';
        this.load();
      }
    });
  }

  private build(items: FundRecommendation[]): FundRecommendationBlock[] {
    return this.funds.filter(f => !f.isDefault).map(fund => {
      const mine = items.filter(r => r.fundId === fund.fundId);
      const ready = mine.filter(r => r.status === 'READY');
      return {
        fundId: fund.fundId,
        fundName: fund.fundName,
        current: ready[0] ?? null,
        latestUnfinished: mine.length && mine[0].status !== 'READY' ? mine[0] : null,
        past: ready.slice(1),
      };
    });
  }
}
