import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { MultiSelect } from 'primeng/multiselect';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { accountPaths } from '../../../../core/config/site-paths';
import { locale } from '../../../../core/i18n';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { IconName } from '../../../../shared/ui/app-icon/icon-registry';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { categoryLabel } from '../../../donations/data-access/coordinator-donations.logic';
import {
  CATEGORIES, FIELDS_BY_KIND, INTENTS, URGENCIES, actionTarget, confidenceTone, corrections, editableFields, excerpt,
  textSegments, type FieldName,
} from '../../data-access/ai-review.logic';
import type {
  Communication, ExtractedFields, MessageKind, NewCommunication, ReviewState,
} from '../../data-access/ai-review.model';
import { AiReviewService } from '../../data-access/ai-review.service';
import { VolunteersService } from '../../data-access/volunteers.service';
import { EXAMPLES, tAi } from './ai-review.i18n';

type StateFilter = ReviewState | 'all';
const KIND_ICON: Record<MessageKind, IconName> = { email: 'mail', messaggio: 'volunteers', nota: 'pin' };
const TARGETS = {
  donations: accountPaths.coordinatorDonations, volunteers: accountPaths.coordinatorVolunteers,
  antiWaste: accountPaths.coordinatorAntiWaste, stocks: accountPaths.coordinatorStocks,
} as const;

/**
 * Coordinator page (task 23): messages read by the AI, the proposed fields and the human decision.
 * The proposal can be corrected before approving; rejecting needs a reason; nothing is applied automatically.
 */
@Component({
  imports: [FormsModule, RouterLink, ButtonDirective, Dialog, InputNumber, InputText, Message, MultiSelect, Select,
    SelectButton, Skeleton, Tag, Textarea, AppIconComponent, PageHeaderComponent],
  templateUrl: './ai-review.component.html',
  styleUrl: './ai-review.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiReviewComponent {
  /** Typed keys; `t` also takes the dynamic ones (intent codes, kinds...). */
  protected readonly tx = tAi;
  protected readonly t = (key: string, params?: Record<string, string | number>) => tAi(key as never, params);
  private readonly api = inject(AiReviewService);
  private readonly volunteersApi = inject(VolunteersService);

  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly items = signal<Communication[]>([]);
  protected readonly counts = signal<Record<ReviewState, number>>({ DA_VALIDARE: 0, APPROVATA: 0, RIFIUTATA: 0 });
  protected readonly pointNames = signal<Map<number, string>>(new Map());
  protected readonly stateFilter = signal<StateFilter>('DA_VALIDARE');
  protected readonly kindFilter = signal<MessageKind | null>(null);
  protected readonly query = signal('');

  protected readonly selected = signal<Communication | null>(null);
  protected readonly form = signal<Partial<ExtractedFields>>({});
  protected readonly rejecting = signal(false);
  protected readonly reason = signal('');
  protected readonly busy = signal(false);
  protected readonly notice = signal<{ severity: 'success' | 'error' | 'warn'; text: string } | null>(null);

  protected readonly dialogOpen = signal(false);
  protected readonly draft = signal<NewCommunication>({ tipo: 'email', testo: '' });
  protected readonly draftError = signal(false);
  protected readonly volunteers = signal<{ label: string; value: number }[]>([]);

  protected readonly stateOptions = computed(() => (['DA_VALIDARE', 'APPROVATA', 'RIFIUTATA', 'all'] as StateFilter[])
    .map((value) => ({ value, label: value === 'all' ? this.t('state.all') : `${this.t('state.' + value)} (${this.counts()[value]})` })));
  protected readonly kindOptions = computed(() => (['email', 'messaggio', 'nota'] as MessageKind[])
    .map((value) => ({ value, label: this.t('kind.' + value) })));
  protected readonly pointOptions = computed(() => [...this.pointNames()].map(([value, label]) => ({ value, label })));
  protected readonly categoryOptions = computed(() => CATEGORIES.map((value) => ({ value, label: categoryLabel(value) })));
  protected readonly urgencyOptions = computed(() => URGENCIES.map((value) => ({ value, label: this.t('urgency.' + value) })));
  protected readonly intentOptions = computed(() => {
    const item = this.selected();
    return item ? INTENTS[item.tipo].map((value) => ({ value, label: this.t('intent.' + value) })) : [];
  });

  protected readonly fields = computed<readonly FieldName[]>(() => { const s = this.selected(); return s ? FIELDS_BY_KIND[s.tipo] : []; });
  protected readonly editable = computed(() => {
    const s = this.selected();
    return !!s && s.stato === 'DA_VALIDARE' && s.analisi?.esito === 'OK';
  });
  protected readonly changes = computed(() => { const s = this.selected(); return s ? corrections(s, this.form()) : {}; });
  protected readonly changeCount = computed(() => Object.keys(this.changes()).length);
  protected readonly segments = computed(() => textSegments(this.selected()?.testo ?? ''));
  protected readonly maskedList = computed(() => Object.entries(this.selected()?.analisi?.dati_oscurati ?? {})
    .filter(([, n]) => n > 0).map(([kind, n]) => this.t('maskedCount.' + kind, { n })).join(', '));
  protected readonly target = computed(() => {
    const action = this.selected()?.analisi?.proposta?.azione_proposta;
    const key = action ? actionTarget(action) : null;
    return key ? TARGETS[key] : null;
  });

  protected readonly kindIcon = KIND_ICON;
  protected readonly excerpt = excerpt;
  protected readonly tone = confidenceTone;
  protected readonly categoryLabel = categoryLabel;

  constructor() {
    // Deep link from the chat: ?tipo=email&id=12 opens that message, whatever its review state.
    const params = inject(ActivatedRoute).snapshot.queryParamMap;
    const kind = params.get('tipo') as MessageKind | null;
    const id = Number(params.get('id'));
    if (kind && FIELDS_BY_KIND[kind] && id) {
      this.stateFilter.set('all');
      this.load({ tipo: kind, id } as Communication);
    } else {
      this.load();
    }
  }

  /** Reload the list, reopen `keep` (or the first item) and then show `message`, if any. */
  protected load(keep = this.selected(), message: { severity: 'success' | 'error' | 'warn'; text: string } | null = null) {
    this.state.set('loading');
    const filter = this.stateFilter();
    this.api.list(this.kindFilter(), filter === 'all' ? null : filter, this.query()).subscribe({
      next: (list) => {
        this.items.set(list.elementi);
        this.counts.set(list.conteggi);
        this.pointNames.set(new Map(list.punti.map((p) => [p.id_punto, p.nome])));
        this.state.set('ready');
        const again = keep && list.elementi.find((i) => i.tipo === keep.tipo && i.id === keep.id);
        if (again) this.open(again);
        else if (list.elementi.length) this.open(list.elementi[0]);
        else this.selected.set(null);
        this.notice.set(message);
      },
      error: (e: { status?: number }) => this.state.set(e.status === 403 ? 'denied' : 'error'),
    });
  }

  protected setState(value: StateFilter) { this.stateFilter.set(value); this.load(null); }
  protected setKind(value: MessageKind | null) { this.kindFilter.set(value ?? null); this.load(null); }
  protected search(value: string) { this.query.set(value); this.load(null); }

  protected open(item: Communication) {
    this.notice.set(null);
    this.rejecting.set(false);
    this.reason.set('');
    this.show(item);
    this.api.detail(item.tipo, item.id).subscribe({ next: (full) => this.selected()?.id === full.id && this.show(full) });
  }

  private show(item: Communication) {
    this.selected.set(item);
    this.form.set(editableFields(item));
  }

  protected isSelected(item: Communication) {
    const s = this.selected();
    return !!s && s.tipo === item.tipo && s.id === item.id;
  }

  protected setField(field: FieldName, value: unknown) {
    this.form.update((f) => ({ ...f, [field]: value }));
  }

  protected value(field: FieldName) {
    return (this.form() as Record<string, unknown>)[field] ?? null;
  }

  protected isChanged(field: FieldName) {
    return field in this.changes();
  }

  protected approve() {
    const s = this.selected();
    if (!s) return;
    const changes = this.changes();
    this.decide(s, { decisione: 'APPROVATA', ...(Object.keys(changes).length ? { correzioni: changes } : {}) }, 'approved');
  }

  protected reject() {
    const s = this.selected();
    if (!s || this.reason().trim().length < 3) return;
    this.decide(s, { decisione: 'RIFIUTATA', motivo: this.reason().trim() }, 'rejected');
  }

  private decide(item: Communication, body: Parameters<AiReviewService['review']>[2], done: 'approved' | 'rejected') {
    this.busy.set(true);
    this.api.review(item.tipo, item.id, body).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.load(updated, { severity: 'success', text: this.t(done) });
      },
      error: (e: { status?: number }) => {
        this.busy.set(false);
        if (e.status === 409) {
          this.load(item, { severity: 'warn', text: this.tx('conflict') });
        } else this.notice.set({ severity: 'error', text: this.tx('saveError') });
      },
    });
  }

  protected reanalyse() {
    const s = this.selected();
    if (!s) return;
    this.busy.set(true);
    this.api.reanalyse(s.tipo, s.id).subscribe({
      next: (updated) => { this.busy.set(false); this.show(updated); this.notice.set({ severity: 'success', text: this.tx('reanalysed') }); },
      error: () => { this.busy.set(false); this.notice.set({ severity: 'error', text: this.tx('saveError') }); },
    });
  }

  // ------------------------------------------------------------ new message
  protected openDialog() {
    this.draft.set({ tipo: 'email', testo: '' });
    this.draftError.set(false);
    this.dialogOpen.set(true);
    if (!this.volunteers().length) {
      this.volunteersApi.roster().subscribe({
        next: (list) => this.volunteers.set(list.map((v) => ({ label: `${v.nome} (n. ${v.id_volontario})`, value: v.id_volontario }))),
      });
    }
  }

  protected setDraft<K extends keyof NewCommunication>(key: K, value: NewCommunication[K]) {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected example(kind: MessageKind) {
    const base = { tipo: kind, testo: EXAMPLES[kind].testo } as NewCommunication;
    if (kind === 'email') Object.assign(base, { oggetto: EXAMPLES.email.oggetto, mittente: EXAMPLES.email.mittente });
    if (kind === 'messaggio') Object.assign(base, { canale: EXAMPLES.messaggio.canale, id_volontario: this.volunteers()[0]?.value });
    if (kind === 'nota') Object.assign(base, { id_punto: this.pointOptions()[0]?.value });
    this.draft.set(base);
  }

  protected readonly draftValid = computed(() => {
    const d = this.draft();
    if (d.testo.trim().length < 3) return false;
    if (d.tipo === 'messaggio') return d.id_volontario != null;
    if (d.tipo === 'nota') return d.id_punto != null;
    return true;
  });

  protected submit() {
    const d = this.draft();
    const body: NewCommunication = { tipo: d.tipo, testo: d.testo.trim() };
    if (d.tipo === 'email') Object.assign(body, d.oggetto ? { oggetto: d.oggetto } : {}, d.mittente ? { mittente: d.mittente } : {});
    if (d.tipo === 'messaggio') Object.assign(body, { id_volontario: d.id_volontario }, d.canale ? { canale: d.canale } : {});
    if (d.tipo === 'nota') Object.assign(body, { id_punto: d.id_punto });
    this.busy.set(true);
    this.api.submit(body).subscribe({
      next: (created) => {
        this.busy.set(false);
        this.dialogOpen.set(false);
        this.stateFilter.set('DA_VALIDARE');
        this.kindFilter.set(null);
        this.query.set('');
        this.load(created);
      },
      error: () => { this.busy.set(false); this.draftError.set(true); },
    });
  }

  // ------------------------------------------------------------ display helpers
  protected origin(item: Communication) {
    const o = item.origine;
    if (item.tipo === 'email') return o.mittente ? this.t('origin.email', { sender: o.mittente }) : this.tx('origin.emailUnknown');
    if (item.tipo === 'messaggio') return this.t('origin.messaggio', { id: o.id_volontario ?? '?', channel: o.canale ?? '—' });
    return this.t('origin.nota', { point: o.nome_punto ?? `#${o.id_punto}`, operator: o.operatore ?? '—' });
  }

  protected intentOf(item: Communication) {
    const intent = item.validato?.intento ?? item.analisi?.proposta?.intento;
    return intent ? this.t('intent.' + intent) : null;
  }

  protected urgencyOf(item: Communication) {
    return item.tipo === 'email' ? (item.validato?.urgenza ?? item.analisi?.proposta?.urgenza ?? null) : null;
  }

  protected stateSeverity(state: ReviewState) {
    return state === 'APPROVATA' ? 'success' : state === 'RIFIUTATA' ? 'secondary' : 'warn';
  }

  protected urgencySeverity(u: string | null) {
    return u === 'ALTA' ? 'danger' : u === 'MEDIA' ? 'warn' : u === 'BASSA' ? 'secondary' : 'info';
  }

  protected percent(v: number | null | undefined) {
    return new Intl.NumberFormat(locale(), { style: 'percent', maximumFractionDigits: 0 }).format(v ?? 0);
  }

  protected dateTime(value: string) {
    const d = new Date(value.length <= 10 ? value + 'T12:00:00' : value);
    const opts: Intl.DateTimeFormatOptions = value.length <= 10
      ? { day: 'numeric', month: 'short', year: 'numeric' }
      : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
    return new Intl.DateTimeFormat(locale(), opts).format(d);
  }

  protected day(value: string | null | undefined) {
    return value ? new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
      .format(new Date(value + 'T12:00:00')) : this.tx('notFound');
  }

  /** Read-only text of a field (approved or rejected messages, and the history). */
  protected display(field: string, value: unknown): string {
    if (value == null || (Array.isArray(value) && !value.length)) return field === 'punti' || field === 'categorie' ? this.tx('none') : this.tx('notFound');
    switch (field) {
      case 'intento': return this.t('intent.' + value);
      case 'urgenza': return this.t('urgency.' + value);
      case 'categorie': return (value as string[]).map(categoryLabel).join(', ');
      case 'punti': return (value as number[]).map((p) => this.pointNames().get(p) ?? `#${p}`).join(', ');
      case 'kg_totale': return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(value as number) + ' kg';
      case 'scadenza':
      case 'data_turno': return this.day(value as string);
      default: return String(value);
    }
  }

  protected pickup(item: Communication) {
    const r = item.analisi?.proposta?.ritiro;
    if (!r) return null;
    const parts = [r.dalle ? this.t('pickupFrom', { from: r.dalle }) : '', r.alle ? this.t('pickupUntil', { until: r.alle }) : ''];
    return this.t('pickup', { when: parts.filter(Boolean).join(' ') });
  }

  protected historyChanges(changes: Record<string, { da: unknown; a: unknown }>) {
    return Object.entries(changes).map(([field, c]) =>
      this.t('historyChange', { field: this.t('field.' + field), from: this.display(field, c.da), to: this.display(field, c.a) }));
  }

  protected dateInput(value: unknown) {
    return typeof value === 'string' ? value : '';
  }
}
