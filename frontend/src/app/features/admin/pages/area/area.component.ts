import { tAdmin } from '../../admin.i18n';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Message } from 'primeng/message';
import { Toast } from 'primeng/toast';
import { accountPaths } from '../../../../core/config/site-paths';
import { AREAS } from '../../data-access/admin.logic';
import { TableViewComponent } from '../data/table-view/table-view.component';

/** One area of the platform (donations, stock…): its few tables as tabs, the chosen one below. */
@Component({
  imports: [PageHeaderComponent, RouterLink, ConfirmDialog, Message, Toast, TableViewComponent],
  providers: [ConfirmationService, MessageService],
  templateUrl: './area.component.html',
  styleUrls: ['../admin-page.scss', './area.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AreaComponent {
  protected readonly tx = tAdmin;
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly area = computed(() => AREAS[this.params().get('area') ?? ''] ?? null);
  protected readonly view = computed(() => {
    const views = this.area()?.views ?? [];
    return views.find((v) => v.table === this.query().get('vue')) ?? views[0] ?? null;
  });
  protected readonly dataPath = accountPaths.adminData;
}
