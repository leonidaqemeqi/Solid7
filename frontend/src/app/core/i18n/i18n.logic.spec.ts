import { afterEach, describe, expect, it } from 'vitest';
import { initialLang, interpolate, resolve } from './i18n.logic';
import { defineDictionary } from './i18n.model';
import { activeLang } from './i18n.state';
import { translator } from './translator';

const text = defineDictionary(
  { menu: { profile: 'Il mio profilo', greet: 'Ciao {name}, {count} notifiche' }, only: 'Solo italiano' },
  {
    en: { menu: { profile: 'My profile', greet: 'Hi {name}, {count} notifications' }, only: '' },
    fr: { menu: { profile: 'Mon profil', greet: 'Bonjour {name}, {count} notifications' }, only: '' },
  },
);

describe('i18n logic', () => {
  afterEach(() => activeLang.set('it'));

  it('resolves dot paths and refuses branches', () => {
    expect(resolve(text.it, 'menu.profile')).toBe('Il mio profilo');
    expect(resolve(text.it, 'menu')).toBeUndefined();
    expect(resolve(text.it, 'menu.nope.deeper')).toBeUndefined();
  });

  it('fills parameters and formats numbers for the locale', () => {
    expect(interpolate('{n} kg', { n: 1569.4 }, 'it-IT')).toBe('1569,4 kg');
    expect(interpolate('{n} kg', { n: 1569.4 }, 'en-GB')).toBe('1,569.4 kg');
    expect(interpolate('Ciao {name} {missing}', { name: 'Ana' }, 'it-IT')).toBe('Ciao Ana {missing}');
  });

  it('starts in Italian unless another language was chosen', () => {
    expect(initialLang(null)).toBe('it');
    expect(initialLang('xx')).toBe('it');
    expect(initialLang('fr')).toBe('fr');
  });

  it('follows the active language and falls back to Italian', () => {
    const t = translator(text);
    expect(t('menu.profile')).toBe('Il mio profilo');
    activeLang.set('en');
    expect(t('menu.greet', { name: 'Ana', count: 3 })).toBe('Hi Ana, 3 notifications');
    expect(t('only')).toBe('Solo italiano'); // empty translation → Italian
  });
});
