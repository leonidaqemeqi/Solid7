import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { VolunteeringStats } from './volunteering.logic';

@Injectable({ providedIn: 'root' })
export class VolunteeringService {
  private readonly http = inject(HttpClient);
  stats() {
    return this.http.get<VolunteeringStats>('/api/v1/public/benevolat');
  }
}
