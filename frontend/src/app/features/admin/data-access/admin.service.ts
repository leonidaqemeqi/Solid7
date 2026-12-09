import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  AdminOverview, AdminUser, AdminUserDetail, AuditPage, DataRow, Invitation, NewInvitation, Page, RolesMatrix,
  TableInfo, TablePage, TableQuery, UserChange,
} from './admin.model';

/** Administrator back office API. Every call is checked server-side against the account's permissions. */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/v1/admin';

  overview() {
    return this.http.get<AdminOverview>(`${this.api}/overview`);
  }

  users(params: { q?: string; role?: string; statut?: string; page?: number; size?: number }) {
    return this.http.get<Page<AdminUser>>(`${this.api}/users`, { params: clean(params) });
  }

  user(id: number) {
    return this.http.get<AdminUserDetail>(`${this.api}/users/${id}`);
  }

  changeUser(id: number, change: UserChange) {
    return this.http.patch<AdminUserDetail>(`${this.api}/users/${id}`, change);
  }

  revokeSessions(id: number) {
    return this.http.post<{ closed: number }>(`${this.api}/users/${id}/sessions/revoke`, {});
  }

  setPoints(id: number, points: readonly number[]) {
    return this.http.put<{ points: number[] }>(`${this.api}/users/${id}/points`, { points });
  }

  invitations() {
    return this.http.get<Invitation[]>(`${this.api}/invitations`);
  }

  invite() {
    return this.http.post<NewInvitation>(`${this.api}/invitations`, {});
  }

  revokeInvitation(id: number) {
    return this.http.delete<void>(`${this.api}/invitations/${id}`);
  }

  roles() {
    return this.http.get<RolesMatrix>(`${this.api}/roles`);
  }

  grant(role: string, permission: string, granted: boolean) {
    return this.http.put(`${this.api}/roles/${role}/permissions/${permission}`, { granted });
  }

  audit(params: { action?: string; actor?: number; page?: number; size?: number }) {
    return this.http.get<AuditPage>(`${this.api}/audit`, { params: clean(params) });
  }

  change(id: number) {
    return this.http.get<{ before: Record<string, unknown> | null; after: Record<string, unknown> | null }>(`${this.api}/changes/${id}`);
  }

  tables() {
    return this.http.get<TableInfo[]>(`${this.api}/data`);
  }

  rows(table: string, query: TableQuery) {
    return this.http.get<TablePage>(`${this.api}/data/${table}`, { params: clean(query) });
  }

  createRow(table: string, values: Record<string, unknown>) {
    return this.http.post<DataRow>(`${this.api}/data/${table}`, { values });
  }

  updateRow(table: string, rowid: number, values: Record<string, unknown>) {
    return this.http.patch<DataRow>(`${this.api}/data/${table}/${rowid}`, { values });
  }

  deleteRow(table: string, rowid: number) {
    return this.http.delete<void>(`${this.api}/data/${table}/${rowid}`);
  }
}

/** Drops empty values so they are not sent as query parameters. */
function clean(params: object): Record<string, string | number> {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')) as Record<string, string | number>;
}
