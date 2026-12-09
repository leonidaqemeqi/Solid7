import type { Cell, ColumnInfo, DataRow, TableInfo } from './admin.model';

const ACTIONS: Record<string, string> = {
  'donation.accept': 'Offre acceptée',
  'donation.assign': 'Don affecté à un point',
  'donation.collect': 'Don collecté',
  'donation.refuse': 'Offre refusée',
  'distribution.create': 'Distribution enregistrée',
  'stock.adjust': 'Stock corrigé',
  'point.create': 'Point de retrait créé',
  'point.update': 'Point de retrait modifié',
  'user.suspend': 'Compte suspendu',
  'user.activate': 'Compte réactivé',
  'user.role': 'Rôle modifié',
  'user.rename': 'Nom modifié',
  'user.sessions_revoked': 'Sessions fermées',
  'account.sessions_closed': 'Autres sessions fermées',
  'invitation.issue': 'Invitation créée',
  'invitation.revoke': 'Invitation annulée',
  'admin.bootstrap': 'Premier administrateur créé',
};
const OPERATIONS: Record<string, string> = { create: 'Ligne ajoutée', update: 'Ligne modifiée', delete: 'Ligne supprimée' };

/** French wording of an audit action; back-office edits read « Ligne modifiée · table ». */
export function actionLabel(action: string): string {
  if (ACTIONS[action]) return ACTIONS[action];
  const m = /^admin\.(create|update|delete)\.(.+)$/.exec(action);
  if (m) return `${OPERATIONS[m[1]]} · ${m[2]}`;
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
  const text = typeof value === 'number' ? new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(value) : String(value);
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
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { ...o, timeZone: 'Europe/Rome' }).format(d);
  return at.length > 10 ? `${f({ day: 'numeric', month: 'short', year: 'numeric' })} · ${f({ hour: '2-digit', minute: '2-digit' })}` : f({ day: 'numeric', month: 'short', year: 'numeric' });
}

/** Link sent to a future coordinator: the registration page with the invitation filled in. */
export const invitationLink = (origin: string, token: string) => `${origin}/register?invitation=${encodeURIComponent(token)}`;

/** What each permission allows, grouped as the roles page shows them. */
export const PERMISSIONS: Record<string, { readonly group: string; readonly label: string }> = {
  'donations.create': { group: 'Dons', label: 'Proposer ou enregistrer un don' },
  'donations.read_own': { group: 'Dons', label: 'Voir ses propres dons' },
  'donations.read_all': { group: 'Dons', label: 'Voir tous les dons' },
  'donations.accept': { group: 'Dons', label: 'Accepter une offre' },
  'donations.refuse': { group: 'Dons', label: 'Refuser une offre' },
  'donations.assign': { group: 'Dons', label: 'Affecter un don à un point' },
  'donations.collect': { group: 'Dons', label: 'Enregistrer une collecte' },
  'points.read': { group: 'Stocks et distributions', label: 'Voir les points et les stocks' },
  'stock.adjust': { group: 'Stocks et distributions', label: 'Corriger un stock' },
  'distributions.read': { group: 'Stocks et distributions', label: 'Voir les distributions' },
  'distributions.create': { group: 'Stocks et distributions', label: 'Enregistrer une distribution' },
  'reports.read': { group: 'Stocks et distributions', label: 'Voir les rapports' },
  'settings.manage': { group: 'Stocks et distributions', label: 'Gérer les paramètres des points' },
  'volunteers.read': { group: 'Bénévolat', label: 'Voir les bénévoles' },
  'shifts.manage': { group: 'Bénévolat', label: 'Planifier les créneaux' },
  'missions.read': { group: 'Bénévolat', label: 'Voir les missions' },
  'missions.book': { group: 'Bénévolat', label: 'Réserver une mission' },
  'volunteer.dashboard.read': { group: 'Bénévolat', label: 'Tableau de bord bénévole' },
  'profile.read': { group: 'Compte', label: 'Voir son profil' },
  'profile.edit': { group: 'Compte', label: 'Modifier son profil' },
  'users.read': { group: 'Administration', label: 'Voir les comptes' },
  'users.update': { group: 'Administration', label: 'Modifier les comptes' },
  'users.status': { group: 'Administration', label: 'Suspendre ou réactiver un compte' },
  'users.assign_role': { group: 'Administration', label: 'Changer le rôle d’un compte' },
  'invitations.manage': { group: 'Administration', label: 'Inviter des coordinateurs' },
  'roles.read': { group: 'Administration', label: 'Voir les rôles' },
  'roles.permissions.update': { group: 'Administration', label: 'Modifier les permissions' },
  'permissions.read': { group: 'Administration', label: 'Voir les permissions' },
  'audit.read': { group: 'Administration', label: 'Lire le journal d’audit' },
  'admin.statistics.read': { group: 'Administration', label: 'Voir les statistiques globales' },
  'admin.data.read': { group: 'Administration', label: 'Consulter toutes les données' },
  'admin.data.write': { group: 'Administration', label: 'Modifier les données' },
};

/** Permission codes grouped for display; unknown codes go to « Autres ». */
export function permissionGroups(codes: readonly string[]) {
  const groups = new Map<string, { code: string; label: string }[]>();
  for (const code of codes) {
    const p = PERMISSIONS[code] ?? { group: 'Autres', label: code };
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
    title: 'Donateurs',
    intro: 'Les commerces, entreprises et particuliers qui donnent. Leur compte se gère dans « Utilisateurs ».',
    views: [{ table: 'donatori', label: 'Donateurs' }, { table: 'donor_details', label: 'Type et entreprise' }],
  },
  benevoles: {
    title: 'Bénévoles',
    intro: 'Les bénévoles, leurs créneaux, leurs disponibilités et les présences validées.',
    views: [
      { table: 'turni', label: 'Créneaux' },
      { table: 'volontari', label: 'Bénévoles' },
      { table: 'volunteer_days', label: 'Disponibilités' },
      { table: 'volunteer_attendance', label: 'Présences' },
    ],
  },
  foyers: {
    title: 'Foyers aidés',
    intro: 'Les foyers bénéficiaires, toujours anonymes : taille du foyer, tranche d’âge et quartier.',
    views: [{ table: 'beneficiari', label: 'Foyers' }],
  },
  dons: {
    title: 'Dons',
    intro: 'Toutes les offres de dons, avec leur acceptation ou leur refus.',
    views: [
      { table: 'donazioni', label: 'Tous les dons' },
      { table: 'donazioni_accettate', label: 'Acceptés' },
      { table: 'donazioni_rifiutate', label: 'Refusés' },
    ],
  },
  stocks: {
    title: 'Stocks et points',
    intro: 'Les points de retrait, le stock de chaque catégorie et l’historique des corrections.',
    views: [
      { table: 'punti_ritiro', label: 'Points de retrait' },
      { table: 'giacenze', label: 'Stocks' },
      { table: 'rettifiche_giacenze', label: 'Corrections' },
      { table: 'coordinator_points', label: 'Coordinateurs par point' },
    ],
  },
  distributions: {
    title: 'Distributions',
    intro: 'Chaque remise de produits à un foyer : point, catégorie, quantité et repas équivalents.',
    views: [{ table: 'distribuzioni', label: 'Distributions' }],
  },
};

/** Where a reference to `table` opens: its area page when it has one, otherwise the full database explorer. */
export function tableLink(table: string, dataPath: string, areaPath: string): { path: string[]; view?: string } {
  for (const [key, area] of Object.entries(AREAS)) {
    if (area.views.some((v) => v.table === table)) return { path: [areaPath, key], view: table };
  }
  return { path: [dataPath, table] };
}

const COLUMNS: Record<string, string> = {
  id_donazione: 'Nº don', id_donatore: 'Donateur', id_punto: 'Point', id_volontario: 'Bénévole', id_turno: 'Créneau',
  id_beneficiario_anonimo: 'Foyer', id_distribuzione: 'Nº distribution', id_giacenza: 'Nº stock', id_rettifica: 'Nº correction',
  nome: 'Nom', nome_donatore: 'Nom', tipologia_donatore: 'Type', quartiere: 'Quartier', quartiere_residenza: 'Quartier',
  capacita_max_kg: 'Capacité (kg)', famiglie_assistite: 'Familles suivies', categoria: 'Catégorie', deperibilita: 'Conservation',
  descrizione_prodotto: 'Produit', quantita_kg: 'Quantité (kg)', data_ricezione: 'Proposé le', data_scadenza: 'Péremption',
  stato: 'État', unita: 'Unités', accettata_il: 'Accepté le', motivo: 'Raison', nota: 'Note', rifiutata_il: 'Refusé le',
  rifiutata_da: 'Refusé par', quantita_disponibile_kg: 'Disponible (kg)', soglia_minima_kg: 'Seuil (kg)',
  kg_in_scadenza_48h: 'Périme sous 48 h (kg)', stato_scorte: 'État du stock', ultimo_aggiornamento: 'Mis à jour',
  prima_kg: 'Avant (kg)', dopo_kg: 'Après (kg)', delta_kg: 'Écart (kg)', creata_il: 'Le', creata_da: 'Par',
  fascia_eta: 'Âge', componenti_nucleo: 'Personnes', data_distribuzione: 'Date', kg_distribuiti: 'Kg remis',
  pasti_equivalenti: 'Repas', data_turno: 'Date', fascia_oraria: 'Horaire', ore_durata: 'Heures', mansione: 'Mission',
  data_registrazione: 'Inscrit le', account_id: 'Compte', point_id: 'Point', weekday: 'Jour', shift_id: 'Créneau',
  hours: 'Heures', verified_by: 'Validé par', verified_at: 'Validé le', kind: 'Type', company_name: 'Entreprise',
  email: 'E-mail', name: 'Nom', role: 'Rôle', active: 'Actif', display_name: 'Nom affiché', city: 'Ville', phone: 'Téléphone',
};
/** French heading for a column; unknown columns keep their database name. */
export const columnLabel = (name: string) => COLUMNS[name] ?? name;
