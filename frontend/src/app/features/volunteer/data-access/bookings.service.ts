import { tVolunteer } from '../volunteer.i18n';
import { locale } from '../../../core/i18n';
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { Shift } from './volunteer-dashboard.service';
export const labels = {
  get upcoming() { return tVolunteer('bk.upcoming'); },
  get completed() { return tVolunteer('bk.completed'); },
  get cancelled() { return tVolunteer('bk.cancelled'); },
  get past() { return tVolunteer('bk.past'); },
} as const;
export type Status = keyof typeof labels;
export interface Booking extends Shift {
  key: string;
  status: Status;
  verified_hours: number;
  can_cancel: boolean;
}
export function formatDay(day: string) {
  return new Intl.DateTimeFormat(locale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day + 'T12:00:00Z'));
}
@Injectable({ providedIn: 'root' })
export class BookingsService {
  private http = inject(HttpClient);
  private url = '/api/v1/volunteer/bookings';
  get() {
    return this.http.get<Booking[]>(this.url);
  }
  cancel(id: number) {
    return this.http.post<void>(this.url + '/' + id + '/cancel', {});
  }
}
