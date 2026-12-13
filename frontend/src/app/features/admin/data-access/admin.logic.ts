import { tAdmin } from '../admin.i18n';
import { locale } from '../../../core/i18n';
import type { Cell, ColumnInfo, DataRow, TableInfo } from './admin.model';

/** The dictionary text for `group.code` (dots in the code become underscores), or null when there is none. */
function known(group: string, code: string): string | null {
  const key = `${group}.${code.replace(/\./g, '_')}`;
  const text = tAdmin(key as Parameters<typeof tAdmin>[0]);
  return text === key ? null : text;
}

/** Audit action in plain words; back-office edits read « Row updated · table ». */
export function actionLabel(action: string): string {
  const named = known('act', action);
  if (named) return named;
  const m = /^admin\.(create|update|delete)\.(.+)$/.exec(action);
  if (m) return `${known('op', m[1])} · ${m[2]}`;
  return action;
}

/** Tables grouped as the server lists them, groups in first-seen order. */
export function groupTables(tables: readonly TableInfo[]): { group: string; tables: TableInfo[] }[] {
  const groups = new Map<string, TableInfo[]>();
  for (const t of tables) groups.set(t.group, [...(groups.get(t.group) ?? []), t]);
  return [...groups].map(([group, list]) => ({ group, tables: list }));
}

/** Text shown in a grid cell: dates stay as stored, long text is cut. */
export function cellText(value: Cell, max = 60): string {
  if (value === null || value === undefined) return '—';
  const text = typeof value === 'number' ? new Intl.NumberFormat(locale(), { maximumFractionDigits: 3 }).format(value) : String(value);
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

/** Columns a form can fill: not the automatic id, and not the primary key once the row exists. */
export const formColumns = (columns: readonly ColumnInfo[], creating: boolean) =>
  columns.filter((c) => !c.auto && (creating || !c.pk));

/** Only the fields that changed, as strings or null, ready for the API. */
export function changedValues(row: DataRow | null, form: Record<string, string>, columns: readonly ColumnInfo[]) {
  const out: Record<string, string | null> = {};
  for (const c of columns) {
    const value = form[c.name] ?? '';
    const before = row ? (row[c.name] === null ? '' : String(row[c.name])) : '';
    if (row ? value !== before : value !== '') out[c.name] = value === '' && c.nullable ? null : value;
  }
  return out;
}

/** Form values from a row (or empty for a new one). */
export const formValues = (row: DataRow | null, columns: readonly ColumnInfo[]) =>
  Object.fromEntries(columns.map((c) => [c.name, row && row[c.name] !== null ? String(row[c.name]) : '']));

/** « 9 déc. 2026 · 11:22 » in Turin time for a UTC SQLite timestamp. */
export function stamp(at: string): string {
  const d = new Date(at.replace(' ', 'T') + (at.length > 10 ? 'Z' : 'T12:00:00Z'));
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale(), { ...o, timeZone: 'Europe/Rome' }).format(d);
  return at.length > 10 ? `${f({ day: 'numeric', month: 'short', year: 'numeric' })} · ${f({ hour: '2-digit', minute: '2-digit' })}` : f({ day: 'numeric', month: 'short', year: 'numeric' });
}

/** Link sent to a future coordinator: the registration page with the invitation filled in. */
export const invitationLink = (origin: string, token: string) => `${origin}/register?invitation=${encodeURIComponent(token)}`;

/** What each permission allows, grouped as the roles page shows them. */
export const PERMISSIONS: Record<string, { readonly group: string; readonly label: string }> = {
'donations.create': { get group() { return tAdmin('pg.donations'); }, get label() { return tAdmin('perm.donations_create'); } },
'donations.read_own': { get group() { return tAdmin('pg.donations'); }, get label() { return tAdmin('perm.donations_read_own'); } },
'donations.read_all': { get group() { return tAdmin('pg.donations'); }, get label() { return tAdmin('perm.donations_read_all'); } },
'donations.accept': { get group() { return tAdmin('pg.donations'); }, get label() { return tAdmin('perm.donations_accept'); } },
'donations.refuse': { get group() { return tAdmin('pg.donations'); }, get label() { return tAdmin('perm.donations_refuse'); } },
'donations.assign': { get group() { return tAdmin('pg.donations'); }, get label() { return tAdmin('perm.donations_assign'); } },
'donations.collect': { get group() { return tAdmin('pg.donations'); }, get label() { return tAdmin('perm.donations_collect'); } },
'points.read': { get group() { return tAdmin('pg.stock'); }, get label() { return tAdmin('perm.points_read'); } },
'stock.adjust': { get group() { return tAdmin('pg.stock'); }, get label() { return tAdmin('perm.stock_adjust'); } },
'distributions.read': { get group() { return tAdmin('pg.stock'); }, get label() { return tAdmin('perm.distributions_read'); } },
'distributions.create': { get group() { return tAdmin('pg.stock'); }, get label() { return tAdmin('perm.distributions_create'); } },
'reports.read': { get group() { return tAdmin('pg.stock'); }, get label() { return tAdmin('perm.reports_read'); } },
'settings.manage': { get group() { return tAdmin('pg.stock'); }, get label() { return tAdmin('perm.settings_manage'); } },
'volunteers.read': { get group() { return tAdmin('pg.volunteering'); }, get label() { return tAdmin('perm.volunteers_read'); } },
'shifts.manage': { get group() { return tAdmin('pg.volunteering'); }, get label() { return tAdmin('perm.shifts_manage'); } },
'missions.read': { get group() { return tAdmin('pg.volunteering'); }, get label() { return tAdmin('perm.missions_read'); } },
'missions.book': { get group() { return tAdmin('pg.volunteering'); }, get label() { return tAdmin('perm.missions_book'); } },
'volunteer.dashboard.read': { get group() { return tAdmin('pg.volunteering'); }, get label() { return tAdmin('perm.volunteer_dashboard_read'); } },
'profile.read': { get group() { return tAdmin('pg.account'); }, get label() { return tAdmin('perm.profile_read'); } },
'profile.edit': { get group() { return tAdmin('pg.account'); }, get label() { return tAdmin('perm.profile_edit'); } },
'users.read': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.users_read'); } },
'users.update': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.users_update'); } },
'users.status': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.users_status'); } },
'users.assign_role': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.users_assign_role'); } },
'invitations.manage': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.invitations_manage'); } },
'roles.read': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.roles_read'); } },
'roles.permissions.update': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.roles_permissions_update'); } },
'permissions.read': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.permissions_read'); } },
'audit.read': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.audit_read'); } },
'admin.statistics.read': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.admin_statistics_read'); } },
'admin.data.read': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.admin_data_read'); } },
'admin.data.write': { get group() { return tAdmin('pg.admin'); }, get label() { return tAdmin('perm.admin_data_write'); } },
};

/** Permission codes grouped for display; unknown codes go to « Autres ». */
export function permissionGroups(codes: readonly string[]) {
  const groups = new Map<string, { code: string; label: string }[]>();
  for (const code of codes) {
    const p = PERMISSIONS[code] ?? { group: tAdmin('pg.other'), label: code };
    groups.set(p.group, [...(groups.get(p.group) ?? []), { code, label: p.label }]);
  }
  return [...groups].map(([group, items]) => ({ group, items }));
}

export interface AreaView {
  readonly table: string;
  readonly label: string;
}
export interface Area {
  readonly title: string;
  readonly intro: string;
  readonly views: readonly AreaView[];
}

/** The administrator's areas: a few related tables each, in plain words. Everything else stays in « Base de données ». */
export const AREAS: Record<string, Area> = {
  donateurs: {
    get title() { return tAdmin('area.donateurs.title'); },
    get intro() { return tAdmin('area.donateurs.intro'); },
    views: [{ table: 'donatori', get label() { return tAdmin('view.donatori'); } }, { table: 'donor_details', get label() { return tAdmin('view.donor_details'); } }],
  },
  benevoles: {
    get title() { return tAdmin('area.benevoles.title'); },
    get intro() { return tAdmin('area.benevoles.intro'); },
    views: [
      { table: 'turni', get label() { return tAdmin('view.turni'); } },
      { table: 'volontari', get label() { return tAdmin('view.volontari'); } },
      { table: 'volunteer_days', get label() { return tAdmin('view.volunteer_days'); } },
      { table: 'volunteer_attendance', get label() { return tAdmin('view.volunteer_attendance'); } },
    ],
  },
  foyers: {
    get title() { return tAdmin('area.foyers.title'); },
    get intro() { return tAdmin('area.foyers.intro'); },
    views: [{ table: 'beneficiari', get label() { return tAdmin('view.beneficiari'); } }],
  },
  dons: {
    get title() { return tAdmin('area.dons.title'); },
    get intro() { return tAdmin('area.dons.intro'); },
    views: [
      { table: 'donazioni', get label() { return tAdmin('view.donazioni'); } },
      { table: 'donazioni_accettate', get label() { return tAdmin('view.donazioni_accettate'); } },
      { table: 'donazioni_rifiutate', get label() { return tAdmin('view.donazioni_rifiutate'); } },
    ],
  },
  stocks: {
    get title() { return tAdmin('area.stocks.title'); },
    get intro() { return tAdmin('area.stocks.intro'); },
    views: [
      { table: 'punti_ritiro', get label() { return tAdmin('view.punti_ritiro'); } },
      { table: 'giacenze', get label() { return tAdmin('view.giacenze'); } },
      { table: 'rettifiche_giacenze', get label() { return tAdmin('view.rettifiche_giacenze'); } },
      { table: 'coordinator_points', get label() { return tAdmin('view.coordinator_points'); } },
    ],
  },
  distributions: {
    get title() { return tAdmin('area.distributions.title'); },
    get intro() { return tAdmin('area.distributions.intro'); },
    views: [{ table: 'distribuzioni', get label() { return tAdmin('view.distribuzioni'); } }],
  },
};

/** Where a reference to `table` opens: its area page when it has one, otherwise the full database explorer. */
export function tableLink(table: string, dataPath: string, areaPath: string): { path: string[]; view?: string } {
  for (const [key, area] of Object.entries(AREAS)) {
    if (area.views.some((v) => v.table === table)) return { path: [areaPath, key], view: table };
  }
  return { path: [dataPath, table] };
}

/** Heading for a column; unknown columns keep their database name. */
export const columnLabel = (name: string) => known('col', name) ?? name;
