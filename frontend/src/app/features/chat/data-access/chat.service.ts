import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { ChatMessage, ConversationDetail, ConversationList, MyChat } from './chat.model';

/** In-app chat: a member's own conversation, and the coordination's inbox. */
@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/v1/chat';

  /** `after`: only messages newer than this id (polling). */
  mine(after = 0) {
    return this.http.get<MyChat>(this.api, { params: { dopo: after } });
  }

  send(text: string) {
    return this.http.post<ChatMessage>(`${this.api}/messaggi`, { testo: text });
  }

  markMineRead() {
    return this.http.post<{ ok: boolean }>(`${this.api}/letti`, {});
  }

  conversations(query = '') {
    const params: Record<string, string> = {};
    if (query.trim()) params['q'] = query.trim();
    return this.http.get<ConversationList>(`${this.api}/conversazioni`, { params });
  }

  conversation(id: number, after = 0) {
    return this.http.get<ConversationDetail>(`${this.api}/conversazioni/${id}`, { params: { dopo: after } });
  }

  answer(id: number, text: string) {
    return this.http.post<ChatMessage>(`${this.api}/conversazioni/${id}/messaggi`, { testo: text });
  }

  /** Sends a member message the automatic filter kept out of the AI review. */
  analyse(id: number, messageId: number) {
    return this.http.post<ChatMessage>(`${this.api}/conversazioni/${id}/messaggi/${messageId}/analizza`, {});
  }

  markRead(id: number) {
    return this.http.post<{ ok: boolean }>(`${this.api}/conversazioni/${id}/letti`, {});
  }
}
