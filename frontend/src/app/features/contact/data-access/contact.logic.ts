/** Contact page content and the e-mail draft built from the form (no server-side sending, see task 18). */
export const SUBJECTS = [
  'Devenir volontaire',
  'Proposer un don',
  'Proposer un partenariat',
  'Demande d’aide alimentaire',
  'Presse et médias',
  'Autre question',
] as const;

export interface ContactMessage {
  readonly name: string;
  readonly email: string;
  readonly subject: string;
  readonly message: string;
}

export function mailtoLink(to: string, m: ContactMessage) {
  const body = `${m.message.trim()}\n\n— ${m.name.trim()} (${m.email.trim()})`;
  return `mailto:${to}?subject=${encodeURIComponent(m.subject + ' — Buby Solidale')}&body=${encodeURIComponent(body)}`;
}

/** OpenStreetMap search for the organisation's city (no embedded map, so no third-party tracking on the page). */
export function mapLink(city: string) {
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(city)}`;
}

export const FAQ = [
  {
    q: 'Comment puis-je devenir volontaire ?',
    a: 'Créez un compte bénévole depuis la page « S’impliquer », puis réservez une mission ouverte dans votre espace. Un coordinateur valide ensuite vos heures.',
  },
  {
    q: 'Puis-je faire un don en nature (aliments, matériel) ?',
    a: 'Oui. Depuis « Faire un don », décrivez vos produits, leur quantité et leur date de péremption ; un coordinateur accepte l’offre et choisit le point de retrait.',
  },
  {
    q: 'Comment proposer un partenariat ?',
    a: 'Choisissez le sujet « Proposer un partenariat » dans le formulaire ci-dessus et présentez votre organisation et vos surplus habituels.',
  },
  {
    q: 'Où se déroulent vos actions ?',
    a: 'À Torino, dans nos points de retrait de quartier (Centro, Lingotto, San Salvario, Aurora, Mirafiori, Vanchiglia) et lors des collectes annoncées dans les actualités.',
  },
] as const;
