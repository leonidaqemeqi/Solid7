import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { ImpactReport } from './reports.model';

/** Impact KPIs, stock alerts and report breakdowns for a period. */
@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly http = inject(HttpClient);

  report(from: string, to: string) {
    return this.http.get<ImpactReport>('/api/v1/kpi', { params: { dal: from, al: to } });
  }
}
