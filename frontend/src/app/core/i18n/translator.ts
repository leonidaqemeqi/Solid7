import { interpolate, resolve } from './i18n.logic';
import type { Dictionary, Params, Paths, Tree } from './i18n.model';
import { activeLang, activeLocale } from './i18n.state';

export type Translate<T extends Tree> = (key: Paths<T>, params?: Params) => string;

/**
 * A typed translate function for one dictionary. Works anywhere (component, service, logic file) without injection,
 * and is reactive: called from a template or a computed, the text changes when the language changes.
 *
 *   protected readonly t = translator(antiWasteText);
 *   {{ t('tiles.need', { month }) }}
 *
 * A key missing in the active language falls back to Italian, then to the key itself (visible, so it gets noticed).
 */
export function translator<T extends Tree>(dictionary: Dictionary<T>): Translate<T> {
  return (key, params) => {
    // `||`: an empty translation (not written yet) also falls back to Italian.
    const text = resolve(dictionary[activeLang()] as Tree, key) || resolve(dictionary.it, key) || key;
    return interpolate(text, params, activeLocale());
  };
}
