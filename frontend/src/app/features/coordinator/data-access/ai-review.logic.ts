import type { Communication, ExtractedFields, MessageKind } from './ai-review.model';

export type FieldName = keyof ExtractedFields;

/** Same lists as the backend (app/ai/communications.py FIELDS, app/ai/extractor.py INTENTS). */
export const FIELDS_BY_KIND: Record<MessageKind, readonly FieldName[]> = {
  email: ['intento', 'categorie', 'kg_totale', 'scadenza', 'urgenza', 'punti'],
  messaggio: ['intento', 'data_turno', 'dalle', 'alle', 'ritardo_minuti', 'punti'],
  nota: ['intento', 'categorie', 'kg_totale', 'scadenza', 'famiglie', 'punti'],
};
export const INTENTS: Record<MessageKind, readonly string[]> = {
  email: ['OFFERTA_DONAZIONE', 'RICHIESTA_INFORMAZIONI', 'ANNULLAMENTO', 'ALTRO'],
  messaggio: ['DISPONIBILITA_TURNO', 'DISDETTA_TURNO', 'SEGNALAZIONE_RITARDO', 'ALTRO'],
  nota: ['FABBISOGNO', 'ECCEDENZA', 'ALTRO'],
};
export const CATEGORIES = [
  'Frutta e Verdura', 'Latticini e Formaggi', 'Pasta e Cereali', 'Prodotti da Forno',
  'Scatolame e Legumi', 'Prodotti Infanzia', 'Beni Prima Necessità (Igiene)',
] as const;
export const URGENCIES = ['ALTA', 'MEDIA', 'NORMALE', 'BASSA'] as const;

/** Editable copy of the fields of one kind, taken from the validated values or else the proposal. */
export function editableFields(item: Communication): Partial<ExtractedFields> {
  const source = item.validato ?? item.analisi?.proposta ?? null;
  const out: Partial<ExtractedFields> = {};
  if (!source) return out;
  for (const f of FIELDS_BY_KIND[item.tipo]) {
    const v = source[f];
    (out as Record<string, unknown>)[f] = Array.isArray(v) ? [...v] : (v ?? null);
  }
  return out;
}

function same(a: unknown, b: unknown) {
  if (Array.isArray(a) || Array.isArray(b)) {
    const x = [...((a as unknown[]) ?? [])].map(String).sort();
    const y = [...((b as unknown[]) ?? [])].map(String).sort();
    return x.length === y.length && x.every((v, i) => v === y[i]);
  }
  return (a ?? null) === (b ?? null) || (a === '' && b == null) || (b === '' && a == null);
}

/** Only the fields the reviewer changed, ready for the review request; empty strings become null. */
export function corrections(item: Communication, form: Partial<ExtractedFields>): Partial<ExtractedFields> {
  const proposal = item.analisi?.proposta;
  if (!proposal) return {};
  const out: Record<string, unknown> = {};
  for (const f of FIELDS_BY_KIND[item.tipo]) {
    const value = (form as Record<string, unknown>)[f];
    if (!same(value, proposal[f])) out[f] = value === '' ? null : value;
  }
  return out as Partial<ExtractedFields>;
}

export type Segment = { text: string; masked: string | null };

/** Split the anonymised text so the placeholders ([NOME_OSCURATO]...) can be shown as labels. */
export function textSegments(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(/\[([A-Z]+)_OSCURAT[OA]\]/g)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), masked: null });
    out.push({ text: m[0], masked: m[1].toLowerCase() });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), masked: null });
  return out;
}

export function confidenceTone(value: number | null | undefined): 'success' | 'warn' | 'danger' {
  if (value == null) return 'danger';
  return value >= 0.8 ? 'success' : value >= 0.6 ? 'warn' : 'danger';
}

/** Where the coordinator applies the proposed action by hand (the AI changes nothing itself). */
export function actionTarget(action: string): 'donations' | 'volunteers' | 'antiWaste' | 'stocks' | null {
  switch (action) {
    case 'REGISTRARE_OFFERTA':
    case 'AGGIORNARE_OFFERTA':
      return 'donations';
    case 'ASSEGNARE_TURNO':
    case 'TROVARE_SOSTITUTO':
    case 'AVVISARE_PUNTO':
      return 'volunteers';
    case 'TRASFERIRE_ECCEDENZA':
      return 'antiWaste';
    case 'SEGNALARE_FABBISOGNO':
      return 'stocks';
    default:
      return null;
  }
}

/** First lines of the text for the list, cut on a word. */
export function excerpt(text: string, max = 140) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).trimEnd() + '…';
}
