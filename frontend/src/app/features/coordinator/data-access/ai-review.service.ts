import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  Communication, CommunicationList, MessageKind, NewCommunication, ReviewDecision, ReviewState,
} from './ai-review.model';

/** Communications analysed by the AI, and the coordinator's review of each proposal. */
@Injectable({ providedIn: 'root' })
export class AiReviewService {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/v1/comunicazioni';

  list(kind: MessageKind | null, state: ReviewState | null, query: string) {
    const params: Record<string, string> = {};
    if (kind) params['tipo'] = kind;
    if (state) params['stato'] = state;
    if (query.trim()) params['q'] = query.trim();
    return this.http.get<CommunicationList>(this.api, { params });
  }

  detail(kind: MessageKind, id: number) {
    return this.http.get<Communication>(`${this.api}/${kind}/${id}`);
  }

  submit(body: NewCommunication) {
    return this.http.post<Communication>(this.api, body);
  }

  reanalyse(kind: MessageKind, id: number) {
    return this.http.post<Communication>(`${this.api}/${kind}/${id}/analizza`, {});
  }

  review(kind: MessageKind, id: number, decision: ReviewDecision) {
    return this.http.post<Communication>(`${this.api}/${kind}/${id}/revisione`, decision);
  }
}
