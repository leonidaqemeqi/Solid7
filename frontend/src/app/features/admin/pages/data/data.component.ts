import { tAdmin } from '../../admin.i18n';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { Toast } from 'primeng/toast';
import { map } from 'rxjs';
import { accountPaths } from '../../../../core/config/site-paths';
import { groupTables } from '../../data-access/admin.logic';
import { AdminService } from '../../data-access/admin.service';
import { TableViewComponent } from './table-view/table-view.component';

/** Data explorer: every table of the database, grouped by area, with the chosen one on the right. */
@Component({
  imports: [PageHeaderComponent, FormsModule, RouterLink, RouterLinkActive, ConfirmDialog, InputText, Message, Skeleton, Toast, TableViewComponent],
  providers: [ConfirmationService, MessageService],
  templateUrl: './data.component.html',
  styleUrls: ['../admin-page.scss', './data.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataComponent {
  protected readonly tx = tAdmin;
  private readonly api = inject(AdminService);
  protected readonly table = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('table'))), { initialValue: null });
  protected readonly tables = rxResource({ stream: () => this.api.tables() });
  protected readonly find = signal('');
  protected readonly groups = computed(() => {
    const q = this.find().trim().toLocaleLowerCase();
    const list = (this.tables.value() ?? []).filter((t) => !q || (t.label + ' ' + t.name).toLocaleLowerCase().includes(q));
    return groupTables(list);
  });
  protected readonly info = computed(() => this.tables.value()?.find((t) => t.name === this.table()) ?? null);
  protected readonly base = accountPaths.adminData;
}
