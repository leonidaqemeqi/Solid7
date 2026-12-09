import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import type { DonationJourney } from './journey.model';
export interface Offer {
  id_punto: number | null;
  /** Pickup point name, null while unassigned. */
  nome_punto?: string | null;
  id_donazione: number;
  categoria: string;
  descrizione_prodotto: string;
  quantita_kg: number;
  stato: string;
  motivo_rifiuto?: string | null;
  nota_rifiuto?: string | null;
  data_ricezione: string;
  data_scadenza: string;
  deperibilita: string;
}
export interface Need {
  category: string;
  point: string;
  available: number;
  target: number;
}
@Injectable({ providedIn: 'root' })
export class DonorDashboardService {
  private http = inject(HttpClient);
  ownOffers(){return this.http.get<Offer[]>('/api/v1/donazioni')}
  /** A donation's path from the offer to the families (own donations only). */
  journey(id: number) {
    return this.http.get<DonationJourney>(`/api/v1/donazioni/${id}/percorso`);
  }
  read() {
    return forkJoin({
      offers: this.ownOffers(),
      needs: this.http.get<Need[]>('/api/v1/donor/needs'),
    });
  }
}
