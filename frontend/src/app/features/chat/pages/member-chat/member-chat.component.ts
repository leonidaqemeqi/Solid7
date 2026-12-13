import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import type { HttpErrorResponse } from '@angular/common/http';
import { Avatar } from 'primeng/avatar';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { AccountService } from '../../../../core/services/account.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { POLL_MS, lastId, mergeMessages } from '../../data-access/chat.logic';
import type { ChatMessage } from '../../data-access/chat.model';
import { ChatService } from '../../data-access/chat.service';
import { SUGGESTIONS, tChat } from '../../chat.i18n';
import { ChatThreadComponent } from '../../ui/chat-thread/chat-thread.component';

/** Donor or volunteer page: one conversation with the coordination team, refreshed every few seconds. */
@Component({
  imports: [Avatar, ButtonDirective, Message, AppIconComponent, PageHeaderComponent, ChatThreadComponent],
  templateUrl: './member-chat.component.html',
  styleUrl: './member-chat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberChatComponent {
  protected readonly t = (key: string, params?: Record<string, string | number>) => tChat(key as never, params);
  private readonly api = inject(ChatService);
  private readonly account = inject(AccountService);

  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly messages = signal<ChatMessage[]>([]);
  protected readonly sending = signal(false);
  protected readonly sendError = signal(false);
  protected readonly draft = signal('');
  protected readonly suggestions = computed(() => SUGGESTIONS[this.account.user()?.role === 'volunteer' ? 'volunteer' : 'donor']);

  constructor() {
    this.refresh(true);
    const timer = setInterval(() => document.visibilityState === 'visible' && this.refresh(), POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected refresh(first = false) {
    if (!first && this.state() !== 'ready') return;
    this.api.mine(first ? 0 : lastId(this.messages())).subscribe({
      next: (chat) => {
        this.messages.update((m) => mergeMessages(m, chat.messaggi));
        this.state.set('ready');
        if (chat.non_letti) this.api.markMineRead().subscribe();
      },
      error: (e: HttpErrorResponse) => first && this.state.set(e.status === 403 ? 'denied' : 'error'),
    });
  }

  protected retry() {
    this.state.set('loading');
    this.refresh(true);
  }

  protected send(text: string) {
    this.sending.set(true);
    this.sendError.set(false);
    this.api.send(text).subscribe({
      next: (message) => {
        this.messages.update((m) => mergeMessages(m, [message]));
        this.draft.set('');
        this.sending.set(false);
      },
      error: () => {
        this.sendError.set(true);
        this.sending.set(false);
      },
    });
  }
}
