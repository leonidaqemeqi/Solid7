import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import type { ColumnInfo, DataRow, TableInfo } from './admin.model';
import { actionLabel, cellText, changedValues, formColumns, formValues, groupTables, invitationLink, permissionGroups, stamp, tableLink, columnLabel, AREAS } from './admin.logic';

const col = (name: string, over: Partial<ColumnInfo> = {}): ColumnInfo => ({
  name, type: 'text', required: false, nullable: true, pk: false, auto: false, default: null, fk: null, ...over,
});
const table = (name: string, group: string): TableInfo => ({ name, label: name, group, create: true, update: true, delete: true, rows: 0 });

describe('admin logic', () => {
  it('words audit actions in French', () => {
    expect(actionLabel('user.suspend')).toBe('Compte suspendu');
    expect(actionLabel('admin.update.punti_ritiro')).toBe('Ligne modifiée · punti_ritiro');
    expect(actionLabel('custom.thing')).toBe('custom.thing');
  });

  it('groups tables in the order the server lists them', () => {
    const g = groupTables([table('a', 'Dons'), table('b', 'Accès'), table('c', 'Dons')]);
    expect(g.map((x) => [x.group, x.tables.map((t) => t.name)])).toEqual([['Dons', ['a', 'c']], ['Accès', ['b']]]);
  });

  it('formats cells', () => {
    expect(cellText(null)).toBe('—');
    expect(cellText(1234.5)).toBe('1\u202f234,5');
    expect(cellText('x'.repeat(80), 10)).toBe('xxxxxxxxx…');
  });

  it('builds forms and sends only what changed', () => {
    const cols = [col('id', { pk: true, auto: true, type: 'integer' }), col('nome', { nullable: false }), col('note')];
    expect(formColumns(cols, true).map((c) => c.name)).toEqual(['nome', 'note']);
    const row = { _rowid: 1, id: 1, nome: 'Nord', note: null } as DataRow;
    const form = formValues(row, formColumns(cols, false));
    expect(form).toEqual({ nome: 'Nord', note: '' });
    expect(changedValues(row, { ...form, note: '' }, cols.slice(1))).toEqual({});
    expect(changedValues(row, { nome: 'Sud', note: 'x' }, cols.slice(1))).toEqual({ nome: 'Sud', note: 'x' });
    expect(changedValues(null, { nome: 'Sud', note: '' }, cols.slice(1))).toEqual({ nome: 'Sud' });
  });

  it('formats times and invitation links', () => {
    expect(stamp('2026-12-09 10:22:52')).toBe('9 déc. 2026 · 11:22');
    expect(invitationLink('http://localhost:4200', 'a b')).toBe('http://localhost:4200/register?invitation=a%20b');
  });

  it('groups permissions with French labels', () => {
    const g = permissionGroups(['donations.accept', 'users.read', 'new.code']);
    expect(g.map((x) => x.group)).toEqual(['Dons', 'Administration', 'Autres']);
    expect(g[2].items[0].label).toBe('new.code');
  });

  it('opens references in their area, or in the full explorer', () => {
    expect(tableLink('punti_ritiro', '/admin/data', '/admin/gestion')).toEqual({ path: ['/admin/gestion', 'stocks'], view: 'punti_ritiro' });
    expect(tableLink('accounts', '/admin/data', '/admin/gestion')).toEqual({ path: ['/admin/data', 'accounts'] });
    expect(Object.values(AREAS).every((a) => a.views.length <= 4)).toBe(true);
    expect(columnLabel('quantita_kg')).toBe('Quantité (kg)');
    expect(columnLabel('autre')).toBe('autre');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
