import { tVolunteer } from '../volunteer.i18n';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { Shift } from './volunteer-dashboard.service';
import type { Person } from '../../../shared/ui/avatar-stack/avatar-stack.logic';
export interface Mission extends Shift {
  favorite: boolean;
  /** Volunteers already coming to the same point that day. */
  team?: readonly Person[];
}
export const categories = ['Toutes', 'Collecte', 'Tri', 'Distribution', 'Autres'] as const;
export function category(s: string) {
  return /collect|raccolta/i.test(s)
    ? 'Collecte'
    : /tri\b|sorting|smistamento/i.test(s)
      ? 'Tri'
      : /distrib/i.test(s)
        ? 'Distribution'
        : 'Autres';
}
/** Display name of a mission category (the codes stay French: they are filter values). */
export const CATEGORY_NAMES: Record<string, string> = {
  get Toutes() { return tVolunteer('cat.all'); },
  get Collecte() { return tVolunteer('cat.collect'); },
  get Tri() { return tVolunteer('cat.sort'); },
  get Distribution() { return tVolunteer('cat.distribution'); },
  get Autres() { return tVolunteer('cat.other'); },
};
export const categoryName = (c: string) => CATEGORY_NAMES[c] ?? c;
export const photos = {
  Collecte: 'harvest.jpg',
  Tri: 'packing.jpg',
  Distribution: 'distribution.webp',
  Autres: 'team.webp',
};
@Injectable({ providedIn: 'root' })
export class MissionsService {
  private http = inject(HttpClient);
  private url = '/api/v1/volunteer/missions';
  get() {
    return this.http.get<Mission[]>(this.url);
  }
  favorite(m: Mission) {
    return this.http.put<void>(this.url + '/' + m.id + '/favorite', null, {
      params: { enabled: !m.favorite },
    });
  }
  book(id: number) {
    return this.http.post(this.url + '/' + id + '/booking', {});
  }
}
