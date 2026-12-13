import { tAdmin } from '../../../admin.i18n';
import { ProfileCardComponent } from '../../../../../shared/ui/profile-card/profile-card.component';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { MultiSelect } from 'primeng/multiselect';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';
import { Observable, map } from 'rxjs';
import { accountPaths } from '../../../../../core/config/site-paths';
import { AccountService, type Role, roleLabels } from '../../../../../core/services/account.service';
import { actionLabel, stamp } from '../../../data-access/admin.logic';
import { AdminService } from '../../../data-access/admin.service';

/** One account in the side panel: identity, activity, and the actions an administrator may take. */
@Component({
  selector: 'app-user-detail',
  imports: [ProfileCardComponent, FormsModule, RouterLink, ButtonDirective, InputText, Message, MultiSelect, Select, Skeleton],
  templateUrl: './user-detail.component.html',
  styleUrl: './user-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserDetailComponent {
  protected readonly tx = tAdmin;
  private readonly api = inject(AdminService);
  private readonly confirm = inject(ConfirmationService);
  private readonly toast = inject(MessageService);
  private readonly me = inject(AccountService).user;
  readonly userId = input.required<number>();
  readonly changed = output<void>();

  protected readonly user = rxResource({ params: () => this.userId(), stream: ({ params }) => this.api.user(params) });
  protected readonly allPoints = rxResource({
    stream: () => this.api.rows('punti_ritiro', { size: 100, tri: 'nome', ordre: 'asc' }).pipe(
      map((p) => p.items.map((r) => ({ label: String(r['nome']), value: Number(r['id_punto']) }))),
    ),
  });
  protected readonly self = computed(() => this.me()?.id === this.userId());
  protected readonly role = linkedSignal(() => this.user.value()?.role ?? null);
  protected readonly name = linkedSignal(() => this.user.value()?.display_name ?? '');
  protected readonly points = linkedSignal<number[]>(() => [...(this.user.value()?.points ?? [])]);
  protected readonly busy = signal(false);

  protected readonly roles = computed(() => Object.entries(roleLabels).map(([value, label]) => ({ label, value })));
  protected readonly roleLabels = roleLabels;
  protected readonly action = actionLabel;
  protected readonly stamp = stamp;
  protected readonly auditPath = accountPaths.adminAudit;

  protected saveName() {
    const name = this.name().trim();
    if (!name || name === this.user.value()?.display_name) return;
    this.run(this.api.changeUser(this.userId(), { display_name: name }), tAdmin('ud.nameSaved'));
  }

  protected saveRole() {
    const u = this.user.value();
    const role = this.role() as Role;
    if (!u || role === u.role) return;
    this.confirm.confirm({
      header: tAdmin('ud.changeRole'),
      message: tAdmin('ud.roleMsg', { name: u.display_name, from: roleLabels[u.role], to: roleLabels[role] }),
      acceptLabel: tAdmin('ud.changeRole'), rejectLabel: tAdmin('common.cancel'), rejectButtonProps: { outlined: true, severity: 'secondary' },
      accept: () => this.run(this.api.changeUser(u.id, { role }), tAdmin('ud.roleChanged')),
      reject: () => this.role.set(u.role),
    });
  }

  protected toggleActive() {
    const u = this.user.value();
    if (!u) return;
    const suspend = !!u.active;
    this.confirm.confirm({
      header: suspend ? tAdmin('ud.suspendTitle') : tAdmin('ud.reactivateTitle'),
      message: suspend
        ? tAdmin('ud.suspendMsg', { name: u.display_name })
        : tAdmin('ud.reactivateMsg', { name: u.display_name }),
      acceptLabel: suspend ? tAdmin('ud.suspendShort') : tAdmin('ud.reactivateShort'), rejectLabel: tAdmin('common.cancel'),
      acceptButtonProps: { severity: suspend ? 'danger' : 'primary' }, rejectButtonProps: { outlined: true, severity: 'secondary' },
      accept: () => this.run(this.api.changeUser(u.id, { active: !suspend }), suspend ? tAdmin('ud.suspended') : tAdmin('ud.reactivated')),
    });
  }

  protected revoke() {
    this.run(this.api.revokeSessions(this.userId()), tAdmin('ud.sessionsClosed'), (r) => tAdmin('ud.closedN', { n: r.closed }));
  }

  protected savePoints() {
    this.run(this.api.setPoints(this.userId(), this.points()), tAdmin('ud.pointsSaved'));
  }

  private run<T>(request: Observable<T>, title: string, detail?: (r: T) => string) {
    this.busy.set(true);
    request.subscribe({
      next: (r) => {
        this.busy.set(false);
        this.toast.add({ severity: 'success', summary: title, detail: detail?.(r), life: 4000 });
        this.user.reload();
        this.changed.emit();
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.role.set(this.user.value()?.role ?? null);
        this.toast.add({ severity: 'error', summary: tAdmin('us.failed'),
          detail: typeof e.error?.detail === 'string' ? e.error.detail : tAdmin('common.later'), life: 6000 });
      },
    });
  }

  protected cardTags(active: number, self: boolean) {
    return [active ? tAdmin('us.active') : tAdmin('us.suspended'), ...(self ? [tAdmin('us.you')] : [])];
  }
}
