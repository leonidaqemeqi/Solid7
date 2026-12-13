import { tAdmin } from '../../admin.i18n';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { TableModule, type TableLazyLoadEvent } from 'primeng/table';
import { TableEmptyComponent } from '../../../../shared/ui/table-empty/table-empty.component';
import { pageReport, keepLast, skeletonRows } from '../../../../shared/ui/table-empty/table-states';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';
import { actionLabel, stamp } from '../../data-access/admin.logic';
import { AdminService } from '../../data-access/admin.service';

const FAMILIES: Record<string, string> = {
  get donation() { return tAdmin('fam.donation'); }, get distribution() { return tAdmin('fam.distribution'); },
  get stock() { return tAdmin('fam.stock'); }, get point() { return tAdmin('fam.point'); }, get user() { return tAdmin('fam.user'); },
  get account() { return tAdmin('fam.account'); }, get invitation() { return tAdmin('fam.invitation'); }, get admin() { return tAdmin('fam.admin'); },
  get shift() { return tAdmin('fam.shift'); }, get migration() { return tAdmin('fam.migration'); },
};

/** Every recorded action, newest first. The log cannot be edited or deleted. */
@Component({
  imports: [PageHeaderComponent, FormsModule, ButtonDirective, Message, Select, Skeleton, TableModule, TableEmptyComponent],
  templateUrl: './audit.component.html',
  styleUrls: ['../admin-page.scss', './audit.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditComponent {
  protected readonly tx = tAdmin;
  private readonly api = inject(AdminService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly family = signal('');
  protected readonly actor = signal<number | null>(Number(this.route.snapshot.queryParamMap.get('acteur')) || null);
  protected readonly first = signal(0);
  protected readonly size = signal(30);
  protected readonly log = rxResource({
    params: () => ({ action: this.family() ? this.family() + '.' : '', actor: this.actor() ?? undefined, page: this.first() / this.size() + 1, size: this.size() }),
    stream: ({ params }) => this.api.audit(params),
  });
  protected readonly shown = keepLast(this.log);
  protected get report() { return pageReport(); }
  protected readonly placeholders = skeletonRows(8);
  /** PrimeNG wants a mutable array: the page's rows, or skeleton rows before the first answer. */
  protected readonly rows = computed(() => [...(this.shown()?.items ?? this.placeholders)]);
  protected readonly action = actionLabel;
  protected readonly stamp = stamp;

  protected options(families: readonly string[]) {
    return [{ label: tAdmin('au.all'), value: '' }, ...families.map((f) => ({ label: FAMILIES[f] ?? f, value: f }))];
  }

  protected setFamily(f: string) {
    this.family.set(f);
    this.first.set(0);
  }

  protected clearActor() {
    this.actor.set(null);
    this.first.set(0);
    void this.router.navigate([], { queryParams: {} });
  }

  protected load(e: TableLazyLoadEvent) {
    this.first.set(e.first ?? 0);
    this.size.set(e.rows ?? 30);
  }
}
