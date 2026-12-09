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

  protected readonly roles = Object.entries(roleLabels).map(([value, label]) => ({ label, value }));
  protected readonly roleLabels = roleLabels;
  protected readonly action = actionLabel;
  protected readonly stamp = stamp;
  protected readonly auditPath = accountPaths.adminAudit;

  protected saveName() {
    const name = this.name().trim();
    if (!name || name === this.user.value()?.display_name) return;
    this.run(this.api.changeUser(this.userId(), { display_name: name }), 'Nom mis à jour');
  }

  protected saveRole() {
    const u = this.user.value();
    const role = this.role() as Role;
    if (!u || role === u.role) return;
    this.confirm.confirm({
      header: 'Changer le rôle',
      message: `${u.display_name} passera de « ${roleLabels[u.role]} » à « ${roleLabels[role]} ». Ses accès changent immédiatement.`,
      acceptLabel: 'Changer le rôle', rejectLabel: 'Annuler', rejectButtonProps: { outlined: true, severity: 'secondary' },
      accept: () => this.run(this.api.changeUser(u.id, { role }), 'Rôle modifié'),
      reject: () => this.role.set(u.role),
    });
  }

  protected toggleActive() {
    const u = this.user.value();
    if (!u) return;
    const suspend = !!u.active;
    this.confirm.confirm({
      header: suspend ? 'Suspendre le compte' : 'Réactiver le compte',
      message: suspend
        ? `${u.display_name} sera déconnecté partout et ne pourra plus se connecter. Ses données sont conservées.`
        : `${u.display_name} pourra de nouveau se connecter.`,
      acceptLabel: suspend ? 'Suspendre' : 'Réactiver', rejectLabel: 'Annuler',
      acceptButtonProps: { severity: suspend ? 'danger' : 'primary' }, rejectButtonProps: { outlined: true, severity: 'secondary' },
      accept: () => this.run(this.api.changeUser(u.id, { active: !suspend }), suspend ? 'Compte suspendu' : 'Compte réactivé'),
    });
  }

  protected revoke() {
    this.run(this.api.revokeSessions(this.userId()), 'Sessions fermées', (r) => `${r.closed} session${r.closed > 1 ? 's' : ''} fermée${r.closed > 1 ? 's' : ''}.`);
  }

  protected savePoints() {
    this.run(this.api.setPoints(this.userId(), this.points()), 'Points suivis enregistrés');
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
        this.toast.add({ severity: 'error', summary: 'Action impossible',
          detail: typeof e.error?.detail === 'string' ? e.error.detail : 'Réessayez dans un instant.', life: 6000 });
      },
    });
  }

  protected cardTags(active: number, self: boolean) {
    return [active ? 'Actif' : 'Suspendu', ...(self ? ['Vous'] : [])];
  }
}
