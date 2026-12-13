import { tActions } from '../../actions.i18n';
import { ChangeDetectionStrategy, Component, inject, computed, signal } from '@angular/core';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { DialogService } from '../../../../core/services/dialog.service';
import { actions, SolidarityAction } from '../../data/actions.data';
@Component({
  selector: 'b-action-catalog',
  imports: [AppIconComponent],
  templateUrl: './action-catalog.component.html',
  styleUrl: './action-catalog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActionCatalogComponent {
  protected readonly tx = tActions;
  private readonly dialogs = inject(DialogService);
  protected readonly categories = actions.slice(0, 4);
  protected readonly selected = signal('');
  protected readonly visible = computed(() =>
    actions.filter((action) => !this.selected() || action.category === this.selected()),
  );
  protected details(action: SolidarityAction) {
    this.dialogs.open({ title: action.title, text: action.detail });
  }
}
