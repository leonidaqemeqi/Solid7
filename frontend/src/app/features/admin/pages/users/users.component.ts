import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { UserAvatarComponent } from '../../../../shared/ui/user-avatar/user-avatar.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Drawer } from 'primeng/drawer';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { TableModule, type TableLazyLoadEvent } from 'primeng/table';
import { TableEmptyComponent } from '../../../../shared/ui/table-empty/table-empty.component';
import { PAGE_REPORT, keepLast, skeletonRows } from '../../../../shared/ui/table-empty/table-states';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';
import { Toast } from 'primeng/toast';
import { debounceTime } from 'rxjs';
import { AccountService, roleLabels } from '../../../../core/services/account.service';
import { stamp } from '../../data-access/admin.logic';
import { AdminService } from '../../data-access/admin.service';
import { InvitationsPanelComponent } from './invitations-panel/invitations-panel.component';
import { UserDetailComponent } from './user-detail/user-detail.component';

/** Every account: search, filter by role and status, then manage one in the side panel. */
@Component({
  imports: [PageHeaderComponent, UserAvatarComponent, FormsModule, ButtonDirective, ConfirmDialog, Drawer, InputText, Message, Select, Skeleton, TableModule, TableEmptyComponent, Tag, Toast,
    InvitationsPanelComponent, UserDetailComponent],
  providers: [ConfirmationService, MessageService],
  templateUrl: './users.component.html',
  styleUrls: ['../admin-page.scss', './users.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersComponent {
  private readonly api = inject(AdminService);
  protected readonly me = inject(AccountService).user;
  protected readonly canInvite = computed(() => !!this.me()?.permissions?.includes('invitations.manage'));

  protected readonly q = signal('');
  private readonly query = toSignal(toObservable(this.q).pipe(debounceTime(250)), { initialValue: '' });
  protected readonly role = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('role') ?? '');
  protected readonly status = signal('');
  protected readonly first = signal(0);
  protected readonly size = signal(20);
  protected readonly openId = signal<number | null>(null);

  protected readonly users = rxResource({
    params: () => ({ q: this.query(), role: this.role(), statut: this.status(), page: this.first() / this.size() + 1, size: this.size() }),
    stream: ({ params }) => this.api.users(params),
  });

  protected readonly shown = keepLast(this.users);
  protected readonly report = PAGE_REPORT;
  protected readonly placeholders = skeletonRows(8);
  /** PrimeNG wants a mutable array: the page's rows, or skeleton rows before the first answer. */
  protected readonly rows = computed(() => [...(this.shown()?.items ?? this.placeholders)]);

  protected readonly roleOptions = [{ label: 'Tous les rôles', value: '' },
    ...Object.entries(roleLabels).map(([value, label]) => ({ label, value }))];
  protected readonly statusOptions = [{ label: 'Tous les statuts', value: '' }, { label: 'Actifs', value: 'actif' }, { label: 'Suspendus', value: 'suspendu' }];
  protected readonly roleLabels = roleLabels;
  protected readonly stamp = stamp;

  protected filter(set: () => void) {
    set();
    this.first.set(0);
  }

  protected load(e: TableLazyLoadEvent) {
    this.first.set(e.first ?? 0);
    this.size.set(e.rows ?? 20);
  }

  protected roleName(role: string) {
    return roleLabels[role as keyof typeof roleLabels] ?? role;
  }

  protected severity(role: string) {
    return role === 'administrator' ? 'contrast' : role === 'coordinator' ? 'info' : role === 'donor' ? 'warn' : 'success';
  }
}
