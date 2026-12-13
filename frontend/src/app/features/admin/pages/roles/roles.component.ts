import { tAdmin } from '../../admin.i18n';
import { TableModule } from 'primeng/table';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { Toast } from 'primeng/toast';
import { AccountService } from '../../../../core/services/account.service';
import { PERMISSIONS, permissionGroups } from '../../data-access/admin.logic';
import type { RoleGrants } from '../../data-access/admin.model';
import { AdminService } from '../../data-access/admin.service';

/** Which role may do what. Changes apply at once to every account of the role. */
@Component({
  imports: [TableModule, PageHeaderComponent, FormsModule, ButtonDirective, Checkbox, Message, Skeleton, Toast],
  providers: [MessageService],
  templateUrl: './roles.component.html',
  styleUrls: ['../admin-page.scss', './roles.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesComponent {
  protected readonly tx = tAdmin;
  private readonly api = inject(AdminService);
  private readonly toast = inject(MessageService);
  private readonly me = inject(AccountService).user;
  protected readonly canEdit = computed(() => !!this.me()?.permissions?.includes('roles.permissions.update'));
  protected readonly matrix = rxResource({ stream: () => this.api.roles() });
  protected readonly groups = computed(() => permissionGroups(this.matrix.value()?.permissions ?? []));
  /** One row per permission, in group order, for the grouped table. */
  protected readonly rows = computed(() => this.groups().flatMap((g) => g.items.map((p) => ({ ...p, group: g.group }))));
  protected readonly pending = signal('');
  protected readonly labels = PERMISSIONS;

  protected has(role: RoleGrants, code: string) {
    return role.permissions.includes(code);
  }

  protected toggle(role: RoleGrants, code: string, granted: boolean) {
    const key = role.code + code;
    this.pending.set(key);
    this.api.grant(role.code, code, granted).subscribe({
      next: () => {
        this.pending.set('');
        this.toast.add({ severity: 'success', summary: granted ? tAdmin('ro.granted') : tAdmin('ro.removed'),
          detail: `${role.label} · ${PERMISSIONS[code]?.label ?? code}`, life: 3000 });
        this.matrix.reload();
      },
      error: (e: HttpErrorResponse) => {
        this.pending.set('');
        this.toast.add({ severity: 'error', summary: tAdmin('ro.failed'),
          detail: typeof e.error?.detail === 'string' ? e.error.detail : tAdmin('common.later'), life: 6000 });
        this.matrix.reload();
      },
    });
  }
}
