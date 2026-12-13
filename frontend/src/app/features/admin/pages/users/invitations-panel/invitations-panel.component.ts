import { tAdmin } from '../../../admin.i18n';
import { locale } from '../../../../../core/i18n';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { invitationLink } from '../../../data-access/admin.logic';
import { AdminService } from '../../../data-access/admin.service';

/** Creates single-use coordinator invitations. The link is shown once: only its digest is stored. */
@Component({
  selector: 'app-invitations-panel',
  imports: [ButtonDirective, Message],
  templateUrl: './invitations-panel.component.html',
  styleUrl: './invitations-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvitationsPanelComponent {
  protected readonly tx = tAdmin;
  private readonly api = inject(AdminService);
  private readonly toast = inject(MessageService);
  protected readonly list = rxResource({ stream: () => this.api.invitations() });
  protected readonly link = signal('');
  protected readonly busy = signal(false);
  protected readonly copied = signal(false);

  protected create() {
    this.busy.set(true);
    this.api.invite().subscribe({
      next: (r) => {
        this.busy.set(false);
        this.copied.set(false);
        this.link.set(invitationLink(location.origin, r.token));
        this.list.reload();
      },
      error: (e: HttpErrorResponse) => this.fail(e),
    });
  }

  protected copy() {
    void navigator.clipboard?.writeText(this.link()).then(() => this.copied.set(true));
  }

  protected revoke(id: number) {
    this.api.revokeInvitation(id).subscribe({ next: () => this.list.reload(), error: (e: HttpErrorResponse) => this.fail(e) });
  }

  protected expiry(seconds: number) {
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(seconds * 1000);
  }

  private fail(e: HttpErrorResponse) {
    this.busy.set(false);
    this.toast.add({ severity: 'error', summary: tAdmin('us.failed'),
      detail: typeof e.error?.detail === 'string' ? e.error.detail : tAdmin('common.later'), life: 6000 });
  }
}
