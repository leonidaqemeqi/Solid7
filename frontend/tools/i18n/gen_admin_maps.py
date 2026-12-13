"""Writes admin-1.spec.txt: the admin code -> label maps (audit actions, permissions, areas, columns) as dictionary keys.

Codes keep their meaning; dots become underscores so each code is one key (act.donation_accept).
"""
from pathlib import Path

ACTIONS = {  # code: (fr, it, en)
    'donation.accept': ('Offre acceptée', 'Offerta accettata', 'Offer accepted'),
    'donation.assign': ('Don affecté à un point', 'Donazione assegnata a un punto', 'Donation assigned to a point'),
    'donation.collect': ('Don collecté', 'Donazione ritirata', 'Donation collected'),
    'donation.refuse': ('Offre refusée', 'Offerta rifiutata', 'Offer refused'),
    'distribution.create': ('Distribution enregistrée', 'Distribuzione registrata', 'Distribution recorded'),
    'stock.adjust': ('Stock corrigé', 'Scorte rettificate', 'Stock corrected'),
    'point.create': ('Point de retrait créé', 'Punto di ritiro creato', 'Pickup point created'),
    'point.update': ('Point de retrait modifié', 'Punto di ritiro modificato', 'Pickup point updated'),
    'user.suspend': ('Compte suspendu', 'Account sospeso', 'Account suspended'),
    'user.activate': ('Compte réactivé', 'Account riattivato', 'Account reactivated'),
    'user.role': ('Rôle modifié', 'Ruolo modificato', 'Role changed'),
    'user.rename': ('Nom modifié', 'Nome modificato', 'Name changed'),
    'user.sessions_revoked': ('Sessions fermées', 'Sessioni chiuse', 'Sessions closed'),
    'account.sessions_closed': ('Autres sessions fermées', 'Altre sessioni chiuse', 'Other sessions closed'),
    'invitation.issue': ('Invitation créée', 'Invito creato', 'Invitation created'),
    'invitation.revoke': ('Invitation annulée', 'Invito annullato', 'Invitation cancelled'),
    'admin.bootstrap': ('Premier administrateur créé', 'Primo amministratore creato', 'First administrator created'),
}
OPERATIONS = {
    'create': ('Ligne ajoutée', 'Riga aggiunta', 'Row added'),
    'update': ('Ligne modifiée', 'Riga modificata', 'Row updated'),
    'delete': ('Ligne supprimée', 'Riga eliminata', 'Row deleted'),
}
GROUPS = {  # French group name used in the source: (key, it, en)
    'Dons': ('donations', 'Donazioni', 'Donations'),
    'Stocks et distributions': ('stock', 'Scorte e distribuzioni', 'Stock and distributions'),
    'Bénévolat': ('volunteering', 'Volontariato', 'Volunteering'),
    'Compte': ('account', 'Account', 'Account'),
    'Administration': ('admin', 'Amministrazione', 'Administration'),
}
PERMISSIONS = {  # code: (group fr, fr, it, en)
    'donations.create': ('Dons', 'Proposer ou enregistrer un don', 'Proporre o registrare una donazione', 'Offer or record a donation'),
    'donations.read_own': ('Dons', 'Voir ses propres dons', 'Vedere le proprie donazioni', 'See own donations'),
    'donations.read_all': ('Dons', 'Voir tous les dons', 'Vedere tutte le donazioni', 'See all donations'),
    'donations.accept': ('Dons', 'Accepter une offre', 'Accettare un’offerta', 'Accept an offer'),
    'donations.refuse': ('Dons', 'Refuser une offre', 'Rifiutare un’offerta', 'Refuse an offer'),
    'donations.assign': ('Dons', 'Affecter un don à un point', 'Assegnare una donazione a un punto', 'Assign a donation to a point'),
    'donations.collect': ('Dons', 'Enregistrer une collecte', 'Registrare un ritiro', 'Record a pickup'),
    'points.read': ('Stocks et distributions', 'Voir les points et les stocks', 'Vedere punti e scorte', 'See points and stock'),
    'stock.adjust': ('Stocks et distributions', 'Corriger un stock', 'Rettificare le scorte', 'Correct stock'),
    'distributions.read': ('Stocks et distributions', 'Voir les distributions', 'Vedere le distribuzioni', 'See distributions'),
    'distributions.create': ('Stocks et distributions', 'Enregistrer une distribution', 'Registrare una distribuzione', 'Record a distribution'),
    'reports.read': ('Stocks et distributions', 'Voir les rapports', 'Vedere i report', 'See reports'),
    'settings.manage': ('Stocks et distributions', 'Gérer les paramètres des points', 'Gestire le impostazioni dei punti', 'Manage point settings'),
    'volunteers.read': ('Bénévolat', 'Voir les bénévoles', 'Vedere i volontari', 'See volunteers'),
    'shifts.manage': ('Bénévolat', 'Planifier les créneaux', 'Pianificare i turni', 'Plan shifts'),
    'missions.read': ('Bénévolat', 'Voir les missions', 'Vedere le missioni', 'See missions'),
    'missions.book': ('Bénévolat', 'Réserver une mission', 'Prenotare una missione', 'Book a mission'),
    'volunteer.dashboard.read': ('Bénévolat', 'Tableau de bord bénévole', 'Pannello del volontario', 'Volunteer dashboard'),
    'profile.read': ('Compte', 'Voir son profil', 'Vedere il proprio profilo', 'See own profile'),
    'profile.edit': ('Compte', 'Modifier son profil', 'Modificare il proprio profilo', 'Edit own profile'),
    'users.read': ('Administration', 'Voir les comptes', 'Vedere gli account', 'See accounts'),
    'users.update': ('Administration', 'Modifier les comptes', 'Modificare gli account', 'Edit accounts'),
    'users.status': ('Administration', 'Suspendre ou réactiver un compte', 'Sospendere o riattivare un account', 'Suspend or reactivate an account'),
    'users.assign_role': ('Administration', 'Changer le rôle d’un compte', 'Cambiare il ruolo di un account', 'Change an account’s role'),
    'invitations.manage': ('Administration', 'Inviter des coordinateurs', 'Invitare coordinatori', 'Invite coordinators'),
    'roles.read': ('Administration', 'Voir les rôles', 'Vedere i ruoli', 'See roles'),
    'roles.permissions.update': ('Administration', 'Modifier les permissions', 'Modificare i permessi', 'Edit permissions'),
    'permissions.read': ('Administration', 'Voir les permissions', 'Vedere i permessi', 'See permissions'),
    'audit.read': ('Administration', 'Lire le journal d’audit', 'Leggere il registro di audit', 'Read the audit log'),
    'admin.statistics.read': ('Administration', 'Voir les statistiques globales', 'Vedere le statistiche globali', 'See global statistics'),
    'admin.data.read': ('Administration', 'Consulter toutes les données', 'Consultare tutti i dati', 'View all data'),
    'admin.data.write': ('Administration', 'Modifier les données', 'Modificare i dati', 'Edit data'),
}
AREAS = {  # key: (title, intro, [(table, label)]) each as (fr, it, en)
    'donateurs': (('Donateurs', 'Donatori', 'Donors'),
                  ('Les commerces, entreprises et particuliers qui donnent. Leur compte se gère dans « Utilisateurs ».',
                   'Negozi, aziende e privati che donano. Il loro account si gestisce in «Utenti».',
                   'Shops, companies and individuals who donate. Their account is managed in “Users”.'),
                  [('donatori', ('Donateurs', 'Donatori', 'Donors')),
                   ('donor_details', ('Type et entreprise', 'Tipo e azienda', 'Type and company'))]),
    'benevoles': (('Bénévoles', 'Volontari', 'Volunteers'),
                  ('Les bénévoles, leurs créneaux, leurs disponibilités et les présences validées.',
                   'I volontari, i loro turni, le disponibilità e le presenze convalidate.',
                   'Volunteers, their shifts, availability and confirmed attendance.'),
                  [('turni', ('Créneaux', 'Turni', 'Shifts')), ('volontari', ('Bénévoles', 'Volontari', 'Volunteers')),
                   ('volunteer_days', ('Disponibilités', 'Disponibilità', 'Availability')),
                   ('volunteer_attendance', ('Présences', 'Presenze', 'Attendance'))]),
    'foyers': (('Foyers aidés', 'Nuclei aiutati', 'Households helped'),
               ('Les foyers bénéficiaires, toujours anonymes : taille du foyer, tranche d’âge et quartier.',
                'I nuclei beneficiari, sempre anonimi: dimensione, fascia d’età e quartiere.',
                'Beneficiary households, always anonymous: size, age group and district.'),
               [('beneficiari', ('Foyers', 'Nuclei', 'Households'))]),
    'dons': (('Dons', 'Donazioni', 'Donations'),
             ('Toutes les offres de dons, avec leur acceptation ou leur refus.',
              'Tutte le offerte di donazione, con accettazione o rifiuto.',
              'All donation offers, with their acceptance or refusal.'),
             [('donazioni', ('Tous les dons', 'Tutte le donazioni', 'All donations')),
              ('donazioni_accettate', ('Acceptés', 'Accettate', 'Accepted')),
              ('donazioni_rifiutate', ('Refusés', 'Rifiutate', 'Refused'))]),
    'stocks': (('Stocks et points', 'Scorte e punti', 'Stock and points'),
               ('Les points de retrait, le stock de chaque catégorie et l’historique des corrections.',
                'I punti di ritiro, le scorte di ogni categoria e lo storico delle rettifiche.',
                'Pickup points, stock in each category and the correction history.'),
               [('punti_ritiro', ('Points de retrait', 'Punti di ritiro', 'Pickup points')),
                ('giacenze', ('Stocks', 'Scorte', 'Stock')),
                ('rettifiche_giacenze', ('Corrections', 'Rettifiche', 'Corrections')),
                ('coordinator_points', ('Coordinateurs par point', 'Coordinatori per punto', 'Coordinators by point'))]),
    'distributions': (('Distributions', 'Distribuzioni', 'Distributions'),
                      ('Chaque remise de produits à un foyer : point, catégorie, quantité et repas équivalents.',
                       'Ogni consegna di prodotti a un nucleo: punto, categoria, quantità e pasti equivalenti.',
                       'Each handover of products to a household: point, category, quantity and equivalent meals.'),
                      [('distribuzioni', ('Distributions', 'Distribuzioni', 'Distributions'))]),
}
COLUMNS = {  # name: (fr, it, en)
    'id_donazione': ('Nº don', 'N. donazione', 'Donation no.'), 'id_donatore': ('Donateur', 'Donatore', 'Donor'),
    'id_punto': ('Point', 'Punto', 'Point'), 'id_volontario': ('Bénévole', 'Volontario', 'Volunteer'),
    'id_turno': ('Créneau', 'Turno', 'Shift'), 'id_beneficiario_anonimo': ('Foyer', 'Nucleo', 'Household'),
    'id_distribuzione': ('Nº distribution', 'N. distribuzione', 'Distribution no.'), 'id_giacenza': ('Nº stock', 'N. scorta', 'Stock no.'),
    'id_rettifica': ('Nº correction', 'N. rettifica', 'Correction no.'), 'nome': ('Nom', 'Nome', 'Name'),
    'nome_donatore': ('Nom', 'Nome', 'Name'), 'tipologia_donatore': ('Type', 'Tipo', 'Type'),
    'quartiere': ('Quartier', 'Quartiere', 'District'), 'quartiere_residenza': ('Quartier', 'Quartiere', 'District'),
    'capacita_max_kg': ('Capacité (kg)', 'Capacità (kg)', 'Capacity (kg)'),
    'famiglie_assistite': ('Familles suivies', 'Famiglie seguite', 'Families followed'),
    'categoria': ('Catégorie', 'Categoria', 'Category'), 'deperibilita': ('Conservation', 'Conservazione', 'Storage'),
    'descrizione_prodotto': ('Produit', 'Prodotto', 'Product'), 'quantita_kg': ('Quantité (kg)', 'Quantità (kg)', 'Quantity (kg)'),
    'data_ricezione': ('Proposé le', 'Proposta il', 'Offered on'), 'data_scadenza': ('Péremption', 'Scadenza', 'Expiry'),
    'stato': ('État', 'Stato', 'Status'), 'unita': ('Unités', 'Unità', 'Units'), 'accettata_il': ('Accepté le', 'Accettata il', 'Accepted on'),
    'motivo': ('Raison', 'Motivo', 'Reason'), 'nota': ('Note', 'Nota', 'Note'), 'rifiutata_il': ('Refusé le', 'Rifiutata il', 'Refused on'),
    'rifiutata_da': ('Refusé par', 'Rifiutata da', 'Refused by'),
    'quantita_disponibile_kg': ('Disponible (kg)', 'Disponibile (kg)', 'Available (kg)'),
    'soglia_minima_kg': ('Seuil (kg)', 'Soglia (kg)', 'Threshold (kg)'),
    'kg_in_scadenza_48h': ('Périme sous 48 h (kg)', 'Scade entro 48 h (kg)', 'Expires within 48 h (kg)'),
    'stato_scorte': ('État du stock', 'Stato delle scorte', 'Stock status'), 'ultimo_aggiornamento': ('Mis à jour', 'Aggiornato', 'Updated'),
    'prima_kg': ('Avant (kg)', 'Prima (kg)', 'Before (kg)'), 'dopo_kg': ('Après (kg)', 'Dopo (kg)', 'After (kg)'),
    'delta_kg': ('Écart (kg)', 'Differenza (kg)', 'Difference (kg)'), 'creata_il': ('Le', 'Il', 'On'), 'creata_da': ('Par', 'Da', 'By'),
    'fascia_eta': ('Âge', 'Età', 'Age'), 'componenti_nucleo': ('Personnes', 'Persone', 'People'),
    'data_distribuzione': ('Date', 'Data', 'Date'), 'kg_distribuiti': ('Kg remis', 'Kg consegnati', 'Kg handed over'),
    'pasti_equivalenti': ('Repas', 'Pasti', 'Meals'), 'data_turno': ('Date', 'Data', 'Date'), 'fascia_oraria': ('Horaire', 'Orario', 'Time'),
    'ore_durata': ('Heures', 'Ore', 'Hours'), 'mansione': ('Mission', 'Mansione', 'Task'),
    'data_registrazione': ('Inscrit le', 'Iscritto il', 'Signed up on'), 'account_id': ('Compte', 'Account', 'Account'),
    'point_id': ('Point', 'Punto', 'Point'), 'weekday': ('Jour', 'Giorno', 'Day'), 'shift_id': ('Créneau', 'Turno', 'Shift'),
    'hours': ('Heures', 'Ore', 'Hours'), 'verified_by': ('Validé par', 'Convalidato da', 'Confirmed by'),
    'verified_at': ('Validé le', 'Convalidato il', 'Confirmed on'), 'kind': ('Type', 'Tipo', 'Type'),
    'company_name': ('Entreprise', 'Azienda', 'Company'), 'email': ('E-mail', 'E-mail', 'Email'), 'name': ('Nom', 'Nome', 'Name'),
    'role': ('Rôle', 'Ruolo', 'Role'), 'active': ('Actif', 'Attivo', 'Active'), 'display_name': ('Nom affiché', 'Nome visualizzato', 'Display name'),
    'city': ('Ville', 'Città', 'City'), 'phone': ('Téléphone', 'Telefono', 'Phone'),
}

src = (Path(__file__).resolve().parents[2] / 'src/app/features/admin/data-access/admin.logic.ts').read_text(encoding='utf-8')
k = lambda code: code.replace('.', '_')
out = ['# feature: admin', '@ data-access/admin.logic.ts']

# Actions and operations: the maps become a lookup in the dictionary.
start, end = src.index('const ACTIONS'), src.index('/** Tables grouped')
out.append('R ' + src[start:end].rstrip('\n') + ' >>> ' + '''/** The dictionary text for `group.code` (dots in the code become underscores), or null when there is none. */
function known(group: string, code: string): string | null {
  const key = `${group}.${code.replace(/\\./g, '_')}`;
  const text = TX(key as Parameters<typeof tAdmin>[0]);
  return text === key ? null : text;
}

/** Audit action in plain words; back-office edits read « Row updated · table ». */
export function actionLabel(action: string): string {
  const named = known('act', action);
  if (named) return named;
  const m = /^admin\\.(create|update|delete)\\.(.+)$/.exec(action);
  if (m) return `${known('op', m[1])} · ${m[2]}`;
  return action;
}''')
for code, (fr, it, en) in ACTIONS.items():
    out.append(f'K act.{k(code)} | {fr} | {it} | {en}')
for code, (fr, it, en) in OPERATIONS.items():
    out.append(f'K op.{code} | {fr} | {it} | {en}')

# Permissions: getters so group and label follow the language.
for code, (group, fr, it, en) in PERMISSIONS.items():
    line = f"  '{code}': {{ group: '{group}', label: '{fr}' }},"
    assert line in src, line
    out.append(f"R {line} >>> '{code}': {{ get group() {{ return TX('pg.{GROUPS[group][0]}'); }}, get label() {{ return TX('perm.{k(code)}'); }} }},")
    out.append(f'K perm.{k(code)} | {fr} | {it} | {en}')
for fr, (key, it, en) in GROUPS.items():
    out.append(f'K pg.{key} | {fr} | {it} | {en}')
out.append("R const p = PERMISSIONS[code] ?? { group: 'Autres', label: code }; >>> const p = PERMISSIONS[code] ?? { group: TX('pg.other'), label: code };")
out.append('K pg.other | Autres | Altro | Other')

# Areas.
for key, (title, intro, views) in AREAS.items():
    out.append(f"R     title: '{title[0]}',\n    intro: '{intro[0]}', >>>     get title() {{ return TX('area.{key}.title'); }},\n    get intro() {{ return TX('area.{key}.intro'); }},")
    out.append(f'K area.{key}.title | {title[0]} | {title[1]} | {title[2]}')
    out.append(f'K area.{key}.intro | {intro[0]} | {intro[1]} | {intro[2]}')
    for table, label in views:
        out.append(f"R {{ table: '{table}', label: '{label[0]}' }} >>> {{ table: '{table}', get label() {{ return TX('view.{table}'); }} }}")
        out.append(f'K view.{table} | {label[0]} | {label[1]} | {label[2]}')

# Columns.
start = src.index('const COLUMNS')
end = src.index('export const columnLabel')
end = src.index('\n', end) + 1
out.append('R ' + src[start:end].rstrip('\n') + ' >>> ' + '''/** Heading for a column; unknown columns keep their database name. */
export const columnLabel = (name: string) => known('col', name) ?? name;''')
for name, (fr, it, en) in COLUMNS.items():
    out.append(f'K col.{name} | {fr} | {it} | {en}')

Path(__file__).with_name('admin-1.spec.txt').write_text('\n'.join(out) + '\n', encoding='utf-8')
print(len(out), 'lines')
