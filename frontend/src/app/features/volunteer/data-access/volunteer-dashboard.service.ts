import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
export interface Shift {
  id: number;
  title: string;
  point: string;
  district: string;
  day: string;
  slot: string;
  duration: number;
}
export interface Activity {
  kind: 'confirmed' | 'completed' | 'cancelled';
  occurred_at: string;
  point: string;
  title: string;
}
export interface Dashboard {
  completed: number;
  verified_hours: number;
  upcoming: number;
  bookings: Shift[];
  available: Shift[];
  activity: Activity[];
}
@Injectable({ providedIn: 'root' })
export class VolunteerDashboardService {
  private http = inject(HttpClient);
  get() {
    return this.http.get<Dashboard>('/api/v1/volunteer/dashboard');
  }
}
