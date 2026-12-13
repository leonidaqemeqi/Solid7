import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import { serverErrors } from './server-errors.logic';

describe('serverErrors', () => {
  it('attaches FastAPI issues to the matching product fields', () => {
    const result = serverErrors([
      { loc: ['body', 'items', 0, 'data_scadenza'], msg: 'Value error, Expected YYYY-MM-DD', type: 'value_error' },
      { loc: ['body', 'items', 1, 'quantity'], msg: 'Input should be greater than 0', type: 'greater_than' },
      { loc: ['body', 'items', 1, 'descrizione_prodotto'], msg: 'String should have at least 1 character', type: 'string_too_short' },
      { loc: ['body', 'items', 2], msg: 'Value error, Pieces must be whole', type: 'value_error' },
      { loc: ['body', 'notes'], msg: 'too long', type: 'string_too_long' },
    ]);
    expect(result.items.get(0)).toEqual({ expiry: 'Date de péremption invalide (format attendu : jj/mm/aaaa).' });
    expect(result.items.get(1)).toEqual({ quantity: 'Indiquez une quantité positive raisonnable.', description: 'Champ obligatoire.' });
    expect(result.items.get(2)).toEqual({ quantity: 'Les pièces doivent être un nombre entier.' });
    expect(result.notes).toContain('500');
    expect(result.general).toEqual([]);
  });

  it('keeps unknown shapes as one general message', () => {
    expect(serverErrors('Cet envoi a déjà été traité.').general).toEqual(['Cet envoi a déjà été traité.']);
    expect(serverErrors(undefined).general).toEqual(['Données refusées par le serveur.']);
    expect(serverErrors([{ loc: ['body', 'request_id'], type: 'uuid_parsing' }]).general).toEqual(['Valeur invalide.']);
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
