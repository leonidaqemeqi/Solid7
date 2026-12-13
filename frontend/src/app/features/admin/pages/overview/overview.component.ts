import { tAdmin } from '../../admin.i18n';
import { locale } from '../../../../core/i18n';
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
  get IN_ATTESA() { return tAdmin('ds.waiting'); }, get ACCETTATA() { return tAdmin('ds.accepted'); }, get RIFIUTATA() { return tAdmin('ds.refused'); },
  get RITIRATA_STOCCATA() { return tAdmin('ds.stored'); }, get DISTRIBUITA() { return tAdmin('ds.given'); }, get SCADUTA() { return tAdmin('ds.expired'); },
};

/** Administrator home: the whole platform at a glance, with shortcuts to each area. */
@Component({
  imports: [PageHeaderComponent, RouterLink, ButtonDirective, Message, Skeleton],
  templateUrl: './overview.component.html',
  styleUrls: ['../admin-page.scss', './overview.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverviewComponent {
  protected readonly tx = tAdmin;
  private readonly api = inject(AdminService);
  protected readonly data = rxResource({ stream: () => this.api.overview() });
  protected readonly paths = accountPaths;
  protected readonly action = actionLabel;
  protected readonly stamp = stamp;
  protected readonly roles: Role[] = ['administrator', 'coordinator', 'donor', 'volunteer'];
  protected get states() { return Object.entries(STATES); }
  protected readonly areas = Object.entries(AREAS).map(([key, a]) => ({ key, get title() { return a.title; } }));

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }

  protected denied() {
    return (this.data.error() as { status?: number } | undefined)?.status === 403;
  }
}
