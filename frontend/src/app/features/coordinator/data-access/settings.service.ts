import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { CoordinatorSettings, PointSetting, SessionsInfo } from './settings.model';

type PointBody = { nome: string; quartiere: string; capacita_max_kg: number };

/** Network settings (points, thresholds, my points) and account security. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);

  settings() {
    return this.http.get<CoordinatorSettings>('/api/v1/impostazioni');
  }

  createPoint(body: PointBody) {
    return this.http.post<PointSetting>('/api/v1/punti-ritiro', body);
  }

  updatePoint(id: number, body: PointBody) {
    return this.http.put<PointSetting>(`/api/v1/punti-ritiro/${id}`, body);
  }

  saveThresholds(id: number, rows: readonly { categoria: string; soglia_minima_kg: number }[]) {
    return this.http.put<PointSetting>(`/api/v1/punti-ritiro/${id}/soglie`, { soglie: rows });
  }

  saveMyPoints(ids: readonly number[]) {
    return this.http.put<{ miei_punti: number[] }>('/api/v1/impostazioni/miei-punti', { punti: ids });
  }

  sessions() {
    return this.http.get<SessionsInfo>('/api/v1/auth/sessions');
  }

  closeOtherSessions() {
    return this.http.post<{ chiuse: number }>('/api/v1/auth/sessions/close-others', {});
  }

  changePassword(current: string, next: string) {
    return this.http.post<{ ok: boolean }>('/api/v1/auth/password', { attuale: current, nuova: next });
  }
}
