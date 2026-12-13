import { locale } from '../../../../core/i18n';
import { tDonations } from '../../donations.i18n';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Stage } from '../../data-access/coordinator-donations.model';
import type { summary } from '../../data-access/coordinator-donations.logic';

/** Four key figures; each card also filters the list. */
@Component({
  selector: 'app-summary-cards',
  templateUrl: './summary-cards.component.html',
  styleUrl: './summary-cards.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SummaryCardsComponent {
  protected readonly tx = tDonations;
  readonly data = input.required<ReturnType<typeof summary>>();
  readonly active = input<Stage | '' | 'urgent'>('');
  readonly pick = output<Stage | 'urgent'>();

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
