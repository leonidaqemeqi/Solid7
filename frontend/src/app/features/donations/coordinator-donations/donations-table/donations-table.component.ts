import { locale } from '../../../../core/i18n';
import { tDonations } from '../../donations.i18n';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import type { CoordinatorOffer } from '../../data-access/coordinator-donations.model';
import {
  STAGES,
  categoryImage,
  categoryLabel,
  daysLeft,
  expiresSoon,
  stageOf,
} from '../../data-access/coordinator-donations.logic';

interface Row extends CoordinatorOffer {
  readonly stage: (typeof STAGES)[keyof typeof STAGES];
  readonly urgent: boolean;
  readonly expiryLabel: string;
  readonly product: string;
}

/** Sortable, paginated list of donations; a row click selects it. */
@Component({
  selector: 'app-donations-table',
  imports: [TableModule, Tag],
  templateUrl: './donations-table.component.html',
  styleUrl: './donations-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonationsTableComponent {
  protected readonly tx = tDonations;
  readonly offers = input.required<readonly CoordinatorOffer[]>();
  readonly selectedId = input<number | null>(null);
  readonly day = input.required<string>();
  readonly selected = output<number>();

  protected readonly image = categoryImage;
  protected readonly label = categoryLabel;

  protected readonly rows = computed<Row[]>(() =>
    this.offers().map((o) => {
      const d = daysLeft(o, this.day());
      return {
        ...o,
        product: o.descrizione_prodotto || categoryLabel(o.categoria),
        stage: STAGES[stageOf(o)],
        urgent: expiresSoon(o, this.day()),
        expiryLabel:
          d === null ? '—' : d < 0 ? tDonations('dt.past') : d === 0 ? tDonations('dt.today') : d === 1 ? tDonations('dt.tomorrow') : d <= 2 ? tDonations('dt.inDays', { n: d }) : this.date(o.data_scadenza!),
      };
    }),
  );
  protected readonly selection = computed(() => this.rows().find((r) => r.id_donazione === this.selectedId()) ?? null);

  private date(d: string) {
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(d.slice(0, 10) + 'T12:00:00Z'),
    );
  }
}
