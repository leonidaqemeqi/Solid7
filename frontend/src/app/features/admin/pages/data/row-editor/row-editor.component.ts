import { tAdmin } from '../../../admin.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { KeyValuePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { changedValues, columnLabel, formColumns, formValues } from '../../../data-access/admin.logic';
import type { ColumnInfo, DataRow } from '../../../data-access/admin.model';
import { AdminService } from '../../../data-access/admin.service';

/** Form for one row: one field per editable column; only changed fields are sent. */
@Component({
  selector: 'app-row-editor',
  imports: [FormsModule, KeyValuePipe, ButtonDirective, InputText, Message],
  templateUrl: './row-editor.component.html',
  styleUrl: './row-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowEditorComponent {
  protected readonly tx = tAdmin;
  private readonly api = inject(AdminService);
  readonly table = input.required<string>();
  readonly columns = input.required<readonly ColumnInfo[]>();
  readonly row = input<DataRow | null>(null);
  readonly saved = output<void>();
  readonly closed = output<void>();

  protected readonly fields = computed(() => formColumns(this.columns(), !this.row()));
  protected readonly keys = computed(() => (this.row() ? this.columns().filter((c) => c.pk) : []));
  protected readonly form = linkedSignal(() => formValues(this.row(), this.fields()));
  protected readonly changes = computed(() => changedValues(this.row(), this.form(), this.fields()));
  protected readonly busy = signal(false);
  protected readonly label = columnLabel;
  protected readonly error = signal('');

  protected set(name: string, value: string) {
    this.form.update((f) => ({ ...f, [name]: value }));
  }

  protected hint(c: ColumnInfo) {
    const kind = c.type === 'integer' ? tAdmin('re.integer') : c.type === 'real' ? tAdmin('re.number') : tAdmin('re.text');
    return [kind, c.fk ? tAdmin('re.ref', { table: c.fk.table }) : '', c.default !== null ? tAdmin('re.default', { value: String(c.default) }) : '', c.nullable ? tAdmin('re.optional') : '']
      .filter(Boolean).join(' · ');
  }

  protected submit() {
    const values = this.changes();
    if (!Object.keys(values).length || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const row = this.row();
    const request = row ? this.api.updateRow(this.table(), row._rowid, values) : this.api.createRow(this.table(), values);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.saved.emit();
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        const d = e.error?.detail;
        this.error.set(typeof d === 'string' ? d : Array.isArray(d) ? tAdmin('re.invalid') : tAdmin('common.later'));
      },
    });
  }
}
