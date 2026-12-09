import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { accountPaths } from '../../../../core/config/site-paths';
import type { Role } from '../../../../core/services/account.service';
import { AREAS, actionLabel, stamp } from '../../data-access/admin.logic';
import { AdminService } from '../../data-access/admin.service';

const STATES: Record<string, string> = {
  IN_ATTESA: 'En attente', ACCETTATA: 'Acceptés', RIFIUTATA: 'Refusés',
  RITIRATA_STOCCATA: 'En stock', DISTRIBUITA: 'Distribués', SCADUTA: 'Expirés',
};

/** Administrator home: the whole platform at a glance, with shortcuts to each area. */
@Component({
  imports: [PageHeaderComponent, RouterLink, ButtonDirective, Message, Skeleton],
  templateUrl: './overview.component.html',
  styleUrls: ['../admin-page.scss', './overview.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverviewComponent {
  private readonly api = inject(AdminService);
  protected readonly data = rxResource({ stream: () => this.api.overview() });
  protected readonly paths = accountPaths;
  protected readonly action = actionLabel;
  protected readonly stamp = stamp;
  protected readonly roles: Role[] = ['administrator', 'coordinator', 'donor', 'volunteer'];
  protected readonly states = Object.entries(STATES);
  protected readonly areas = Object.entries(AREAS).map(([key, a]) => ({ key, title: a.title }));

  protected kg(v: number) {
    return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v) + ' kg';
  }

  protected denied() {
    return (this.data.error() as { status?: number } | undefined)?.status === 403;
  }
}
