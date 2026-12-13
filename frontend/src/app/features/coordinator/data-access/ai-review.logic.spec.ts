import { describe, expect, it } from 'vitest';

import { actionTarget, confidenceTone, corrections, editableFields, excerpt, textSegments } from './ai-review.logic';
import type { Communication, Proposal } from './ai-review.model';

const proposal = {
  intento: 'DISPONIBILITA_TURNO', data_turno: '2026-11-13', dalle: '08:30', alle: '12:30', ritardo_minuti: null,
  punti: [3], segnali: ['sono libero'], confidenza: 0.9, controlli: [], azione_proposta: 'ASSEGNARE_TURNO', versione: 'x',
} as Proposal;

const item = (over: Partial<Communication> = {}): Communication => ({
  tipo: 'messaggio', id: 1, data: '2026-11-12T09:05:00', origine: {}, testo: 'x', stato: 'DA_VALIDARE',
  data_validazione: null, validato: null,
  analisi: { esito: 'OK', errore: null, versione: 'x', analizzata_il: '', confidenza: 0.9, proposta: proposal, dati_oscurati: {} },
  ...over,
});

describe('ai review logic', () => {
  it('copies only the fields of the kind, from the proposal', () => {
    const form = editableFields(item());
    expect(Object.keys(form)).toEqual(['intento', 'data_turno', 'dalle', 'alle', 'ritardo_minuti', 'punti']);
    (form.punti as number[]).push(5);
    expect(proposal.punti).toEqual([3]);   // a copy, not the proposal itself
  });

  it('prefers the validated values once approved', () => {
    const done = item({ stato: 'APPROVATA', validato: { ...proposal, alle: '13:00' } });
    expect(editableFields(done).alle).toBe('13:00');
  });

  it('sends only what the reviewer changed', () => {
    const it0 = item();
    expect(corrections(it0, editableFields(it0))).toEqual({});
    const form = { ...editableFields(it0), alle: '13:00', punti: [3], ritardo_minuti: null };
    expect(corrections(it0, form)).toEqual({ alle: '13:00' });
    expect(corrections(it0, { ...form, punti: [5, 3], dalle: '' })).toEqual({ alle: '13:00', punti: [5, 3], dalle: null });
  });

  it('shows placeholders as labels', () => {
    expect(textSegments('Chiamate [NOME_OSCURATO] al [TEL_OSCURATO].')).toEqual([
      { text: 'Chiamate ', masked: null }, { text: '[NOME_OSCURATO]', masked: 'nome' },
      { text: ' al ', masked: null }, { text: '[TEL_OSCURATO]', masked: 'tel' }, { text: '.', masked: null },
    ]);
    expect(textSegments('[EMAIL_OSCURATA]')).toEqual([{ text: '[EMAIL_OSCURATA]', masked: 'email' }]);
  });

  it('tones, targets and excerpts', () => {
    expect([confidenceTone(0.9), confidenceTone(0.7), confidenceTone(0.5), confidenceTone(null)])
      .toEqual(['success', 'warn', 'danger', 'danger']);
    expect(actionTarget('TRASFERIRE_ECCEDENZA')).toBe('antiWaste');
    expect(actionTarget('NESSUNA')).toBeNull();
    expect(excerpt('a '.repeat(100), 20).endsWith('…')).toBe(true);
    expect(excerpt('short')).toBe('short');
  });
});
