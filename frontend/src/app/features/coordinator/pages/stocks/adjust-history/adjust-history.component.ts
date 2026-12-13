import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';
import { deltaLabel, fmt } from '../../../data-access/stock-adjust.logic';
import { StockAdjustService } from '../../../data-access/stock-adjust.service';
import { when } from '../../../../donor/data-access/journey.logic';

/** Recent stock corrections at one point: who changed what, and why. */
@Component({
  selector: 'app-adjust-history',
  imports: [Message, Skeleton],
  templateUrl: './adjust-history.component.html',
  styleUrl: './adjust-history.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdjustHistoryComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(StockAdjustService);
  readonly pointId = input.required<number>();
  /** Bumped by the page after each correction, to reload the list. */
  readonly refresh = input(0);

  protected readonly records = rxResource({
    params: () => ({ id: this.pointId(), n: this.refresh() }),
    stream: ({ params }) => this.api.history(params.id),
  });
  protected readonly label = categoryLabel;
  protected readonly fmt = fmt;
  protected readonly delta = deltaLabel;
  protected at(v: string) {
    const w = when(v);
    return `${w.date} · ${w.time}`;
  }
}
