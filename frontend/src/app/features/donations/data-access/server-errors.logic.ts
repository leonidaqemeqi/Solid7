/** Turns a FastAPI 422 `detail` into French messages attached to the donation form fields (task 04b). */
export type ItemField = 'category' | 'description' | 'quantity' | 'unit' | 'weight' | 'storage' | 'expiry';

export interface ServerErrors {
  /** Item index → field → message. */
  readonly items: ReadonlyMap<number, Partial<Record<ItemField, string>>>;
  readonly notes?: string;
  /** Errors that belong to no single field. */
  readonly general: readonly string[];
}

interface Issue {
  loc?: readonly (string | number)[];
  msg?: string;
  type?: string;
}

const FIELDS: Record<string, ItemField> = {
  categoria: 'category',
  descrizione_prodotto: 'description',
  quantity: 'quantity',
  unit: 'unit',
  quantita_kg: 'weight',
  deperibilita: 'storage',
  data_scadenza: 'expiry',
};

function message(issue: Issue, field?: ItemField): string {
  const type = issue.type ?? '';
  const msg = issue.msg ?? '';
  if (field === 'expiry') return 'Date de péremption invalide (format attendu : jj/mm/aaaa).';
  if (type === 'missing') return 'Champ obligatoire.';
  if (type.startsWith('greater_than') || type.startsWith('less_than')) return 'Indiquez une quantité positive raisonnable.';
  if (type === 'string_too_short') return 'Champ obligatoire.';
  if (type === 'string_too_long') return 'Texte trop long.';
  if (type === 'literal_error' || type === 'enum') return 'Choisissez une valeur de la liste.';
  if (type.endsWith('_type') || type.endsWith('_parsing')) return 'Valeur invalide.';
  if (msg.includes('Pieces must be whole')) return 'Les pièces doivent être un nombre entier.';
  if (msg.includes('Weight must match')) return 'Le poids doit correspondre à la quantité en kg.';
  return 'Valeur refusée par le serveur.';
}

/** Reads `detail` from a 422 body; any other shape becomes a single general message. */
export function serverErrors(detail: unknown): ServerErrors {
  const items = new Map<number, Partial<Record<ItemField, string>>>();
  const general: string[] = [];
  let notes: string | undefined;
  if (!Array.isArray(detail)) {
    return { items, general: [typeof detail === 'string' && detail ? detail : 'Données refusées par le serveur.'] };
  }
  for (const issue of detail as Issue[]) {
    const loc = (issue.loc ?? []).filter((part) => part !== 'body');
    if (loc[0] === 'notes') {
      notes = 'Le message ne doit pas dépasser 500 caractères.';
    } else if (loc[0] === 'items' && typeof loc[1] === 'number') {
      const index = loc[1];
      let field = FIELDS[String(loc[2] ?? '')] as ItemField | undefined;
      const msg = issue.msg ?? '';
      if (!field && /Pieces must be whole|Weight must match/.test(msg)) field = msg.includes('Pieces') ? 'quantity' : 'weight';
      const entry = items.get(index) ?? {};
      if (field) entry[field] ??= message(issue, field);
      else general.push(`Produit ${index + 1} : ${message(issue)}`);
      items.set(index, entry);
    } else if (loc[0] === 'items') {
      general.push('Ajoutez entre 1 et 30 produits.');
    } else {
      general.push(message(issue));
    }
  }
  return { items, notes, general };
}
