import { tAdmin } from '../../../admin.i18n';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConfirmationService, type MenuItem, MessageService } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { AppIconComponent } from '../../../../../shared/ui/app-icon/app-icon.component';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { TableModule, type TableLazyLoadEvent } from 'primeng/table';
import { TableEmptyComponent } from '../../../../../shared/ui/table-empty/table-empty.component';
import { pageReport, skeletonRows } from '../../../../../shared/ui/table-empty/table-states';
import { debounceTime } from 'rxjs';
import { accountPaths } from '../../../../../core/config/site-paths';
import { cellText, columnLabel, tableLink } from '../../../data-access/admin.logic';
import type { ColumnInfo, DataRow, TablePage } from '../../../data-access/admin.model';
import { AdminService } from '../../../data-access/admin.service';
import { RowEditorComponent } from '../row-editor/row-editor.component';

/** Rows of one table: search, filter on a column, sort, page, and edit when the table allows it. */
@Component({
  selector: 'app-table-view',
  imports: [FormsModule, RouterLink, ButtonDirective, Dialog, InputText, Message, Menu, AppIconComponent, Skeleton, TableModule, TableEmptyComponent, RowEditorComponent],
  templateUrl: './table-view.component.html',
  styleUrl: './table-view.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableViewComponent {
  protected readonly tx = tAdmin;
  private readonly api = inject(AdminService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmationService);
  private readonly toast = inject(MessageService);
  readonly table = input.required<string>();
  /** Heading to show instead of the table's own label (area pages). */
  readonly title = input<string | null>(null);
  readonly changed = output<void>();

  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  protected readonly colonne = computed(() => this.query().get('colonne') ?? '');
  protected readonly valeur = computed(() => this.query().get('valeur') ?? '');
  protected readonly q = signal('');
  private readonly search = toSignal(toObservable(this.q).pipe(debounceTime(250)), { initialValue: '' });
  protected readonly tri = signal('');
  protected readonly ordre = signal<'asc' | 'desc'>('desc');
  protected readonly first = signal(0);
  protected readonly size = signal(25);
  /** The row in the editor: a row, 'new' for a new one, or null when closed. */
  protected readonly editing = signal<DataRow | 'new' | null>(null);

  protected readonly page = rxResource({
    params: () => ({ table: this.table(), q: this.search(), colonne: this.colonne(), valeur: this.valeur(),
      tri: this.tri(), ordre: this.ordre(), page: this.first() / this.size() + 1, size: this.size() }),
    stream: ({ params: { table, ...query } }) => this.api.rows(table, query),
  });
  /** The last page received for this table: kept on screen, under the loading mask, while the next one loads. */
  protected readonly shown = linkedSignal<{ table: string; page: TablePage | undefined }, TablePage | undefined>({
    source: () => ({ table: this.table(), page: this.page.hasValue() ? this.page.value() : undefined }),
    computation: (s, prev) => s.page ?? (prev?.value?.name === s.table ? prev.value : undefined),
  });
  /** Changing table or filter rebuilds the grid, so its sort and page start fresh. */
  protected readonly gridKey = computed(() => `${this.table()}|${this.colonne()}|${this.valeur()}`);
  protected get report() { return pageReport(); }
  protected readonly placeholders = skeletonRows(8);
  private readonly rowMenu = viewChild<Menu>('rowMenu');
  /** Entries of the ⋮ menu for the row it was opened on; new actions go here. */
  protected readonly menuItems = signal<MenuItem[]>([]);

  protected openMenu(event: Event, row: DataRow, page: TablePage) {
    const key = page.columns.find((c) => c.pk);
    const id = key ? row[key.name] : row._rowid;
    const items: MenuItem[] = [];
    if (key && id !== null) {
      items.push({ label: tAdmin('tv.onlyThis'), iconName: 'eye',
        command: () => void this.router.navigate([], { queryParams: { colonne: key.name, valeur: id }, queryParamsHandling: 'merge' }) });
    }
    items.push({ label: tAdmin('tv.copyNo'), iconName: 'copy', command: () => this.copy(String(id)) });
    if (page.update) items.push({ separator: true }, { label: tAdmin('tv.edit'), iconName: 'edit', command: () => this.editing.set(row) });
    if (page.delete) items.push({ label: tAdmin('tv.delete'), iconName: 'trash', danger: true, command: () => this.remove(row) });
    this.menuItems.set(items);
    this.rowMenu()?.toggle(event);
  }

  private copy(text: string) {
    navigator.clipboard?.writeText(text).then(
      () => this.toast.add({ severity: 'success', summary: tAdmin('tv.copied', { text }), life: 2000 }),
      () => this.toast.add({ severity: 'warn', summary: tAdmin('tv.copyFailed'), detail: tAdmin('tv.number', { text }), life: 4000 }),
    );
  }

  protected rows(p: TablePage) {
    return [...p.items];
  }
  protected readonly cell = cellText;
  protected readonly column = columnLabel;

  /** A reference opens the row it points to, in its area when it has one. */
  protected ref(c: ColumnInfo, value: unknown) {
    const link = tableLink(c.fk!.table, accountPaths.adminData, accountPaths.adminArea);
    return { path: link.path, query: { ...(link.view ? { vue: link.view } : {}), colonne: c.fk!.column, valeur: value } };
  }

  constructor() {
    // A new table or filter starts from its first page, unsorted, without a search.
    effect(() => {
      this.table();
      this.colonne();
      this.valeur();
      this.q.set('');
      this.first.set(0);
      this.tri.set('');
      this.ordre.set('desc');
    });
  }

  /** Page, page size and sort come from the PrimeNG table; the server does the work. */
  protected load(e: TableLazyLoadEvent) {
    this.first.set(e.first ?? 0);
    this.size.set(e.rows ?? 25);
    const field = typeof e.sortField === 'string' ? e.sortField : '';
    this.tri.set(field);
    this.ordre.set(field && e.sortOrder === 1 ? 'asc' : 'desc');
  }

  protected setSearch(v: string) {
    this.q.set(v);
    this.first.set(0);
  }

  protected clearFilter() {
    void this.router.navigate([], { queryParams: { colonne: null, valeur: null }, queryParamsHandling: 'merge' });
  }

  protected saved(created: boolean) {
    this.editing.set(null);
    this.toast.add({ severity: 'success', summary: created ? tAdmin('op.create') : tAdmin('op.update'), life: 3000 });
    this.page.reload();
    this.changed.emit();
  }

  protected remove(row: DataRow) {
    this.confirm.confirm({
      header: tAdmin('tv.deleteTitle'),
      message: tAdmin('tv.deleteMsg', { n: row._rowid, table: this.page.value()?.label ?? '' }),
      acceptLabel: tAdmin('tv.delete'), rejectLabel: tAdmin('common.cancel'),
      acceptButtonProps: { severity: 'danger' }, rejectButtonProps: { outlined: true, severity: 'secondary' },
      accept: () =>
        this.api.deleteRow(this.table(), row._rowid).subscribe({
          next: () => {
            this.toast.add({ severity: 'success', summary: tAdmin('op.delete'), life: 3000 });
            this.page.reload();
            this.changed.emit();
          },
          error: (e: HttpErrorResponse) =>
            this.toast.add({ severity: 'error', summary: tAdmin('tv.deleteFailed'),
              detail: typeof e.error?.detail === 'string' ? e.error.detail : tAdmin('common.later'), life: 7000 }),
        }),
    });
  }

}
