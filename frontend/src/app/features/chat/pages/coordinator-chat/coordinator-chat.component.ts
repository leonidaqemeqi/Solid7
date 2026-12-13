import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import type { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Avatar } from 'primeng/avatar';
import { Badge } from 'primeng/badge';
import { ButtonDirective } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from 'primeng/tabs';
import { Tag } from 'primeng/tag';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { Tooltip } from 'primeng/tooltip';
import { accountPaths } from '../../../../core/config/site-paths';
import { locale } from '../../../../core/i18n';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { tAi } from '../../../coordinator/pages/ai-review/ai-review.i18n';
import { POLL_MS, initials, isoDay, lastId, listStamp, mergeMessages } from '../../data-access/chat.logic';
import type { ChatMessage, ConversationSummary } from '../../data-access/chat.model';
import { ChatService } from '../../data-access/chat.service';
import { tChat } from '../../chat.i18n';
import { ChatThreadComponent } from '../../ui/chat-thread/chat-thread.component';

type Filter = 'all' | 'unread';

/**
 * Coordination inbox: conversations on the left, the open thread in the middle, the member's details and the AI
 * analyses of their messages on the right. Narrow screens show one column at a time.
 */
@Component({
  imports: [FormsModule, RouterLink, Avatar, Badge, ButtonDirective, IconField, InputIcon, InputText, Message, SelectButton,
    Skeleton, Tab, TabList, TabPanel, TabPanels, Tabs, Tag, ToggleSwitch, Tooltip, AppIconComponent, PageHeaderComponent,
    ChatThreadComponent],
  templateUrl: './coordinator-chat.component.html',
  styleUrl: './coordinator-chat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoordinatorChatComponent {
  protected readonly t = (key: string, params?: Record<string, string | number>) => tChat(key as never, params);
  protected readonly tAi = (key: string) => tAi(key as never);
  private readonly api = inject(ChatService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly review = accountPaths.coordinatorAiReview;
  protected readonly initials = initials;

  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly conversations = signal<ConversationSummary[]>([]);
  protected readonly emailOn = signal(false);
  protected readonly query = signal('');
  protected readonly filter = signal<Filter>('all');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly messages = signal<ChatMessage[]>([]);
  protected readonly threadLoading = signal(false);
  protected readonly sending = signal(false);
  protected readonly sendError = signal(false);
  protected readonly draft = signal('');
  protected readonly analysing = signal<number | null>(null);
  protected readonly analyseError = signal(false);
  /** Open by default only where three columns fit. */
  protected readonly infoOpen = signal(typeof matchMedia === 'function' && matchMedia('(min-width: 1500px)').matches);

  protected readonly filterOptions = computed(() => [
    { value: 'all', label: this.t('staff.filterAll') },
    { value: 'unread', label: this.t('staff.filterUnread') },
  ]);
  protected readonly visible = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.conversations().filter((c) => (this.filter() === 'all' || c.non_letti > 0)
      && (!q || (c.utente.nome ?? '').toLowerCase().includes(q)));
  });
  protected readonly unreadTotal = computed(() => this.conversations().reduce((n, c) => n + c.non_letti, 0));
  protected readonly selected = computed(() => this.conversations().find((c) => c.id === this.selectedId()) ?? null);
  protected readonly analyses = computed(() => this.messages().filter((m) => m.analisi).reverse());
  protected readonly stats = computed(() => {
    const all = this.messages();
    return { total: all.length, first: all[0]?.inviato_il ?? null };
  });

  constructor() {
    const wanted = Number(this.route.snapshot.queryParamMap.get('c')) || null;
    this.loadList(wanted);
    const list = setInterval(() => document.visibilityState === 'visible' && this.loadList(), POLL_MS * 2);
    const thread = setInterval(() => document.visibilityState === 'visible' && this.pollThread(), POLL_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(list);
      clearInterval(thread);
    });
  }

  protected loadList(open: number | null = null) {
    this.api.conversations().subscribe({
      next: (list) => {
        this.conversations.set(list.elementi);
        this.emailOn.set(list.email_attiva);
        this.state.set('ready');
        if (open && list.elementi.some((c) => c.id === open)) this.open(open);
      },
      error: (e: HttpErrorResponse) => this.state() === 'loading' && this.state.set(e.status === 403 ? 'denied' : 'error'),
    });
  }

  protected retry() {
    this.state.set('loading');
    this.loadList(this.selectedId());
  }

  protected open(id: number) {
    if (this.selectedId() !== id) {
      this.selectedId.set(id);
      this.messages.set([]);
      this.draft.set('');
      this.sendError.set(false);
      this.threadLoading.set(true);
      void this.router.navigate([], { relativeTo: this.route, queryParams: { c: id }, replaceUrl: true });
    }
    this.api.conversation(id).subscribe({
      next: (detail) => {
        if (this.selectedId() !== id) return;
        this.messages.set(detail.messaggi);
        this.threadLoading.set(false);
        this.markRead(id, detail.non_letti);
      },
      error: () => this.threadLoading.set(false),
    });
  }

  protected close() {
    this.selectedId.set(null);
    void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }

  private pollThread() {
    const id = this.selectedId();
    if (id === null || this.threadLoading()) return;
    this.api.conversation(id, lastId(this.messages())).subscribe((detail) => {
      if (this.selectedId() !== id || !detail.messaggi.length) return;
      this.messages.update((m) => mergeMessages(m, detail.messaggi));
      this.markRead(id, detail.non_letti);
    });
  }

  private markRead(id: number, unread: number) {
    if (!unread) return;
    this.api.markRead(id).subscribe(() =>
      this.conversations.update((list) => list.map((c) => (c.id === id ? { ...c, non_letti: 0 } : c))));
  }

  protected send(text: string) {
    const id = this.selectedId();
    if (id === null) return;
    this.sending.set(true);
    this.sendError.set(false);
    this.api.answer(id, text).subscribe({
      next: (message) => {
        this.messages.update((m) => mergeMessages(m, [message]));
        this.draft.set('');
        this.sending.set(false);
        this.conversations.update((list) => list
          .map((c) => (c.id === id ? { ...c, aggiornata_il: message.inviato_il, ultimo: { lato: message.lato, testo: message.testo, inviato_il: message.inviato_il } } : c))
          .sort((a, b) => b.aggiornata_il.localeCompare(a.aggiornata_il)));
      },
      error: () => {
        this.sendError.set(true);
        this.sending.set(false);
      },
    });
  }

  protected analyse(messageId: number) {
    const id = this.selectedId();
    if (id === null) return;
    this.analysing.set(messageId);
    this.analyseError.set(false);
    this.api.analyse(id, messageId).subscribe({
      next: (message) => {
        this.messages.update((m) => mergeMessages(m, [message]));
        this.analysing.set(null);
      },
      error: () => {
        this.analyseError.set(true);
        this.analysing.set(null);
      },
    });
  }

  protected stamp(iso: string) {
    return listStamp(iso, isoDay(new Date()));
  }

  protected longDate(iso: string | null) {
    return iso ? new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  }

  protected stateSeverity(state: string | null | undefined) {
    return state === 'APPROVATA' ? 'success' : state === 'RIFIUTATA' ? 'danger' : 'warn';
  }
}
