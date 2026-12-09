import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { AdjustRecord, AdjustResult, StockAdjustment } from './stock-adjust.model';

/** Stock corrections: write-offs and physical counts, with their history. */
@Injectable({ providedIn: 'root' })
export class StockAdjustService {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/v1/giacenze/rettifiche';

  adjust(body: StockAdjustment) {
    return this.http.post<AdjustResult>(this.api, body);
  }

  history(pointId: number) {
    return this.http.get<AdjustRecord[]>(this.api, { params: { id_punto: pointId } });
  }
}
