import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { DistributionResult, DistributionRow, Household, NewDistribution } from './distributions.model';

/** Stock movements: receive an assigned donation into stock, give stock to an anonymous household. */
@Injectable({ providedIn: 'root' })
export class DistributionsService {
  private readonly http = inject(HttpClient);

  history(days = 30) {
    return this.http.get<DistributionRow[]>('/api/v1/distribuzioni', { params: { giorni: days } });
  }

  households() {
    return this.http.get<Household[]>('/api/v1/beneficiari');
  }

  create(body: NewDistribution) {
    return this.http.post<DistributionResult>('/api/v1/distribuzioni', body);
  }

  collect(donationId: number) {
    return this.http.post<{ stato: string }>(`/api/v1/donazioni/${donationId}/ritira`, {});
  }
}
