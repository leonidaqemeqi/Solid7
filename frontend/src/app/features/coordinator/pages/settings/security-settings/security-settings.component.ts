import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { passwordProblems, passwordScore } from '../../../data-access/settings.logic';
import type { SessionsInfo } from '../../../data-access/settings.model';
import { SettingsService } from '../../../data-access/settings.service';

const LEVELS = ['Trop court', 'Faible', 'Correct', 'Bon', 'Excellent'];

/** Change the password (other sessions are closed) and close other sessions. */
@Component({
  selector: 'app-security-settings',
  imports: [ReactiveFormsModule, ButtonDirective, InputText, Message],
  templateUrl: './security-settings.component.html',
  styleUrl: './security-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecuritySettingsComponent {
  private readonly api = inject(SettingsService);
  readonly saved = output<string>();

  protected readonly form = new FormGroup({
    current: new FormControl('', { nonNullable: true }),
    next: new FormControl('', { nonNullable: true }),
    confirm: new FormControl('', { nonNullable: true }),
  });
  protected readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly problems = computed(() => passwordProblems(this.value().current ?? '', this.value().next ?? '', this.value().confirm ?? ''));
  protected readonly score = computed(() => passwordScore(this.value().next ?? ''));
  protected readonly level = computed(() => LEVELS[this.score()]);
  protected readonly sent = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly sessions = signal<SessionsInfo | null>(null);
  protected readonly closing = signal(false);

  constructor() {
    this.loadSessions();
  }

  private loadSessions() {
    this.api.sessions().subscribe({ next: (s) => this.sessions.set(s), error: () => this.sessions.set(null) });
  }

  protected submit() {
    this.sent.set(true);
    if (Object.values(this.problems()).some(Boolean) || this.busy()) return;
    const v = this.form.getRawValue();
    this.busy.set(true);
    this.error.set('');
    this.api.changePassword(v.current, v.next).subscribe({
      next: () => {
        this.busy.set(false);
        this.sent.set(false);
        this.form.reset();
        this.loadSessions();
        this.saved.emit('Mot de passe modifié. Vos autres sessions ont été fermées.');
      },
      error: (e: { error?: { detail?: unknown } }) => {
        this.busy.set(false);
        const d = e.error?.detail;
        this.error.set(typeof d === 'string' ? d : 'Mot de passe non modifié. Réessayez.');
      },
    });
  }

  protected closeOthers() {
    this.closing.set(true);
    this.api.closeOtherSessions().subscribe({
      next: (r) => {
        this.closing.set(false);
        this.loadSessions();
        this.saved.emit(r.chiuse ? `${r.chiuse} session(s) fermée(s).` : 'Aucune autre session ouverte.');
      },
      error: () => {
        this.closing.set(false);
        this.error.set('Sessions non fermées. Réessayez.');
      },
    });
  }
}
