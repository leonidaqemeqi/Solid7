import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { CoordinatorOffer, PickupPoint } from './coordinator-donations.model';

/** Coordinator donation workflow: list, accept and assign to a pickup point. */
@Injectable({ providedIn: 'root' })
export class CoordinatorDonationsService {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/v1/donazioni';

  offers() {
    return this.http.get<CoordinatorOffer[]>(this.api, { params: { vista: 'coordinatore' } });
  }

  points() {
    return this.http.get<PickupPoint[]>('/api/v1/punti-ritiro');
  }

  /** `units` is required by the API for hygiene products only. */
  accept(id: number, units?: number) {
    return this.http.post<{ accettata: boolean }>(`${this.api}/${id}/accetta`, units ? { unita: units } : {});
  }

  refuse(id: number, motivo: string, nota: string) {
    return this.http.post<{ stato: string }>(`${this.api}/${id}/rifiuta`, { motivo, nota });
  }

  assign(id: number, pointId: number) {
    return this.http.patch<{ id_punto_destinazione: number }>(`${this.api}/${id}/assegna`, {
      id_punto_destinazione: pointId,
    });
  }
}
