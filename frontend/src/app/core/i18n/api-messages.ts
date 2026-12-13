import { defineDictionary, translator } from './index';

/**
 * The API answers in French. Until it sends error codes, its known messages are translated here, keyed by a short
 * name; anything unknown is shown as the server wrote it. Add a line when a new server message reaches the screen.
 */
const apiText = defineDictionary(
  {
    badLogin: 'Indirizzo o password errati.',
    loginRequired: 'Accesso richiesto.',
    forbidden: 'Il tuo account non può eseguire questa azione.',
  },
  {
    en: { badLogin: 'Wrong email address or password.', loginRequired: 'Please sign in.', forbidden: 'Your account cannot do this.' },
    fr: { badLogin: 'Adresse ou mot de passe incorrect.', loginRequired: 'Connexion requise.', forbidden: 'Votre compte ne peut pas faire cette action.' },
  },
);
const tApi = translator(apiText);

const known: Record<string, Parameters<typeof tApi>[0]> = {
  'Adresse ou mot de passe incorrect.': 'badLogin',
  'Connexion requise.': 'loginRequired',
};

/** A server message in the active language when it is known, else as written; `fallback` when there is none. */
export function apiMessage(detail: unknown, fallback: string): string {
  if (typeof detail !== 'string' || !detail) return fallback;
  return known[detail] ? tApi(known[detail]) : detail;
}
