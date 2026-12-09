import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface ProfileFields {
  display_name: string; first_name: string; last_name: string; biography: string; description: string;
  phone: string; city: string; country: string; avatar: 'forest' | 'seedling' | 'harvest' | null;
  reminder_emails: boolean; donor_kind: 'individual' | 'corporate' | null; company_name: string; weekdays: number[];
}
export interface Profile extends ProfileFields {
  joined_at: string | null; status: 'active' | 'suspended'; pickup_points: string[];
}
@Injectable({providedIn:'root'})
export class ProfileService {
  private readonly http = inject(HttpClient);
  get() { return this.http.get<Profile>('/api/v1/profile'); }
  save(fields: ProfileFields) { return this.http.put<Profile>('/api/v1/profile', fields); }
  /** Sends an already resized picture; answers with the new picture URL. */
  uploadPhoto(photo: Blob) {
    return this.http.put<{ url: string }>('/api/v1/profile/photo', photo, { headers: { 'Content-Type': photo.type } });
  }
  removePhoto() { return this.http.delete<void>('/api/v1/profile/photo'); }
  uploadCover(image: Blob) {
    return this.http.put<{ url: string }>('/api/v1/profile/cover', image, { headers: { 'Content-Type': image.type } });
  }
  removeCover() { return this.http.delete<void>('/api/v1/profile/cover'); }
}
