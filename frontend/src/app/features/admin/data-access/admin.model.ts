import type { Role } from '../../../core/services/account.service';

export interface AuditEntry {
  readonly id: number;
  readonly occurred_at: string;
  readonly action: string;
  readonly target_id: number;
  readonly actor_id?: number | null;
  readonly actor: string | null;
}

/** GET /api/v1/admin/overview */
export interface AdminOverview {
  readonly users: {
    readonly total: number;
    readonly suspended: number;
    readonly new_30d: number;
    readonly sessions: number;
    readonly by_role: Record<Role, { readonly label: string; readonly total: number; readonly suspended: number }>;
  };
  readonly donations: { readonly total: number; readonly kg: number; readonly by_state: Record<string, number> };
  readonly stock: { readonly points: number; readonly kg: number; readonly alerts: number };
  readonly distributions: { readonly total: number; readonly kg_30d: number; readonly households: number };
  readonly shifts: { readonly upcoming: number; readonly open: number };
  readonly invitations: number;
  readonly recent: readonly AuditEntry[];
}

export interface AdminUser {
  readonly id: number;
  readonly email: string;
  readonly role: Role;
  readonly active: number;
  readonly display_name: string;
  readonly joined_at: string | null;
  readonly sessions: number;
  /** Photo or chosen illustration; null shows the initials. */
  readonly photo?: string | null;
}

export interface AdminUserDetail extends AdminUser {
  readonly first_name: string;
  readonly last_name: string;
  readonly phone: string;
  readonly city: string;
  readonly cover?: string | null;
  readonly description?: string | null;
  readonly kind: string | null;
  readonly company_name: string | null;
  readonly points: readonly number[];
  readonly activity: { readonly donations: number; readonly shifts: number; readonly actions: number };
  readonly recent: readonly AuditEntry[];
}

export interface Page<T> {
  readonly total: number;
  readonly items: readonly T[];
}

export interface UserChange {
  readonly role?: Role;
  readonly active?: boolean;
  readonly display_name?: string;
}

export interface Invitation {
  readonly id: number;
  readonly expires: number;
  readonly expired: boolean;
}

export interface NewInvitation {
  readonly id: number;
  readonly token: string;
  readonly expires: number;
}

export interface RoleGrants {
  readonly code: Role;
  readonly label: string;
  readonly accounts: number;
  readonly permissions: readonly string[];
  readonly locked: readonly string[];
}

export interface RolesMatrix {
  readonly roles: readonly RoleGrants[];
  readonly permissions: readonly string[];
}

export interface AuditPage extends Page<AuditEntry> {
  readonly families: readonly string[];
}

export interface TableInfo {
  readonly name: string;
  readonly label: string;
  readonly group: string;
  readonly create: boolean;
  readonly update: boolean;
  readonly delete: boolean;
  readonly rows: number;
}

export interface ColumnInfo {
  readonly name: string;
  readonly type: 'integer' | 'real' | 'text';
  readonly required: boolean;
  readonly nullable: boolean;
  readonly pk: boolean;
  readonly auto: boolean;
  readonly default: string | null;
  readonly fk: { readonly table: string; readonly column: string } | null;
}

export type Cell = string | number | null;
export type DataRow = Record<string, Cell> & { readonly _rowid: number };

export interface TablePage extends Omit<TableInfo, 'rows'> {
  readonly columns: readonly ColumnInfo[];
  readonly total: number;
  readonly items: readonly DataRow[];
}

export interface TableQuery {
  readonly q?: string;
  readonly colonne?: string;
  readonly valeur?: string;
  readonly tri?: string;
  readonly ordre?: 'asc' | 'desc';
  readonly page?: number;
  readonly size?: number;
}
