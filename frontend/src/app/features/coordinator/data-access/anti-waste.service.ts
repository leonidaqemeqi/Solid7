import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { AntiWasteReport, TrendsReport } from './anti-waste.model';

/** Need forecast and kg at risk, for every point or one. */
@Injectable({ providedIn: 'root' })
export class AntiWasteService {
  private readonly http = inject(HttpClient);

  report(horizon: number, point: number | null) {
    const params: Record<string, string> = { orizzonte: String(horizon) };
    if (point !== null) params['punto'] = String(point);
    return this.http.get<AntiWasteReport>('/api/v1/anti-gaspillage', { params });
  }

  trends(months: number, category: string | null) {
    const params: Record<string, string> = { mesi: String(months) };
    if (category !== null) params['categoria'] = category;
    return this.http.get<TrendsReport>('/api/v1/anti-gaspillage/tendenze', { params });
  }
}
