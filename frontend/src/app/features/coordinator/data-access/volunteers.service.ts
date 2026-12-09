import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { NewShift, PlannedShift, RosterVolunteer } from './volunteers.model';

/** Coordinator volunteer planning: roster, shifts and their transitions. */
@Injectable({ providedIn: 'root' })
export class VolunteersService {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/v1/turni';

  roster() {
    return this.http.get<RosterVolunteer[]>('/api/v1/coordinatore/volontari');
  }

  shifts(from: string, to: string) {
    return this.http.get<PlannedShift[]>(this.api, { params: { dal: from, al: to } });
  }

  create(body: NewShift) {
    return this.http.post<PlannedShift>(this.api, body);
  }

  assign(id: number, volunteerId: number) {
    return this.http.patch<PlannedShift>(`${this.api}/${id}/assegna`, { id_volontario: volunteerId });
  }

  complete(id: number, hours?: number) {
    return this.http.patch<PlannedShift>(`${this.api}/${id}/completa`, hours ? { ore: hours } : {});
  }

  cancel(id: number) {
    return this.http.patch<PlannedShift>(`${this.api}/${id}/annulla`, {});
  }
}
