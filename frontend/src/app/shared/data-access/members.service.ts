import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type Observable, shareReplay } from 'rxjs';
import type { MemberCard } from './members.logic';

@Injectable({ providedIn: 'root' })
export class MembersService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<number, Observable<MemberCard>>();

  /** One request per member and page visit; later calls reuse it. */
  get(id: number): Observable<MemberCard> {
    let card = this.cache.get(id);
    if (!card) {
      card = this.http.get<MemberCard>(`/api/v1/members/${id}`).pipe(shareReplay({ bufferSize: 1, refCount: false }));
      this.cache.set(id, card);
    }
    return card;
  }
}
