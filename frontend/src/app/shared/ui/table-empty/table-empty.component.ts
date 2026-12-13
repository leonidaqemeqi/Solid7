import { tCore } from '../../../core/i18n';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The « nothing here » row of a PrimeNG table: put it inside <ng-template #emptymessage> with the column count. */
@Component({
  selector: 'tr[appTableEmpty]',
  template: `
    <td [attr.colspan]="columns()">
      <div class="empty">
        <img [src]="image()" alt="" />
        <b>{{ title() || fallback() }}</b>
        @if (text()) { <span>{{ text() }}</span> }
        <ng-content />
      </div>
    </td>
  `,
  styles: `
    .empty{display:grid;justify-items:center;gap:.3rem;padding:2rem 1rem;text-align:center;color:var(--text-muted)}
    img{height:4.5rem;width:auto;max-width:100%;object-fit:contain;margin-bottom:.3rem}
    b{color:var(--dark);font-size:.95rem}
    span{font-size:.85rem;max-width:28rem}
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableEmptyComponent {
  readonly columns = input(1);
  readonly title = input('');
  protected readonly fallback = () => tCore('common.noResult');
  readonly text = input('');
  readonly image = input('images/dashboard/empty.png');
}
