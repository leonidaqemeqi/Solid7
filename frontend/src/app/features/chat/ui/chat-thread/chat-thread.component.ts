import {
  ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, input, model, output, viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Avatar } from 'primeng/avatar';
import { ButtonDirective } from 'primeng/button';
import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { Tooltip } from 'primeng/tooltip';
import { accountPaths } from '../../../../core/config/site-paths';
import { locale } from '../../../../core/i18n';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { textSegments } from '../../../coordinator/data-access/ai-review.logic';
import { tAi } from '../../../coordinator/pages/ai-review/ai-review.i18n';
import { MAX_LENGTH, cleanDraft, dayKind, groupThread, initials, isoDay, timeOf } from '../../data-access/chat.logic';
import type { ChatMessage, ChatSide } from '../../data-access/chat.model';
import { tChat } from '../../chat.i18n';

/**
 * One conversation: messages grouped by day, bubbles on the writer's side, masked personal data shown as labels,
 * and the composer (Enter sends, Shift+Enter adds a line). Used by members and by the coordination.
 */
@Component({
  selector: 'app-chat-thread',
  imports: [FormsModule, RouterLink, Avatar, ButtonDirective, Skeleton, Tag, Textarea, Tooltip, AppIconComponent],
  templateUrl: './chat-thread.component.html',
  styleUrl: './chat-thread.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatThreadComponent {
  readonly messages = input.required<readonly ChatMessage[]>();
  /** The side of the person using the screen: their bubbles go on the right. */
  readonly me = input.required<ChatSide>();
  /** Coordination view: shows the AI proposal made from each member message. */
  readonly staff = input(false);
  readonly peerName = input<string | null>(null);
  readonly peerAvatar = input<string | null>(null);
  readonly loading = input(false);
  readonly sending = input(false);
  readonly draft = model('');
  /** Id of the message being sent to the AI by hand. */
  readonly analysing = input<number | null>(null);
  readonly send = output<string>();
  readonly analyse = output<number>();

  protected readonly t = (key: string, params?: Record<string, string | number>) => tChat(key as never, params);
  protected readonly tAi = (key: string) => tAi(key as never);
  protected readonly max = MAX_LENGTH;
  protected readonly review = accountPaths.coordinatorAiReview;
  protected readonly time = timeOf;
  protected readonly segments = textSegments;
  protected readonly initials = initials;

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  protected readonly groups = computed(() => groupThread(this.messages(), this.me()));
  protected readonly tooLong = computed(() => this.draft().length > MAX_LENGTH);
  protected readonly canSend = computed(() => !this.sending() && cleanDraft(this.draft()) !== null);

  constructor() {
    // Follow the newest message, unless the reader has scrolled up to read older ones.
    let count = 0;
    afterRenderEffect(() => {
      const total = this.messages().length;
      const el = this.scroller()?.nativeElement;
      if (!el || total === count) return;
      const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
      if (count === 0 || nearBottom || this.messages().at(-1)?.lato === this.me()) el.scrollTop = el.scrollHeight;
      count = total;
    });
  }

  protected dayLabel(day: string): string {
    const kind = dayKind(day, isoDay(new Date()));
    if (kind !== 'date') return this.t(`day.${kind}`);
    return new Date(`${day}T12:00:00`).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  }

  protected maskedSummary(m: ChatMessage): string {
    const n = Object.values(m.dati_oscurati).reduce((a, b) => a + b, 0);
    return n ? this.t('masked', { n }) : '';
  }

  protected stateSeverity(state: string | null | undefined) {
    return state === 'APPROVATA' ? 'success' : state === 'RIFIUTATA' ? 'danger' : 'warn';
  }

  protected keydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.submit();
    }
  }

  protected submit() {
    const text = cleanDraft(this.draft());
    if (text && !this.sending()) this.send.emit(text);
  }
}
