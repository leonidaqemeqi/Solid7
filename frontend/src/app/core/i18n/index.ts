import { coreText, type CoreKey } from './core.i18n';
import { translator } from './translator';

export * from './i18n.model';
export { activeLang, locale } from './i18n.state';
export { translator, type Translate } from './translator';
export { fmt } from './format';
export { coreText, type CoreKey } from './core.i18n';

/** Core text, e.g. `tCore('nav.dashboard')`. */
export const tCore = translator(coreText);

/**
 * Give a config object a `label` read from the dictionary each time it is displayed, so static menus and link lists
 * follow the language without changing the code that renders them.
 */
export function labelled<T extends object>(key: CoreKey, rest: T): T & { readonly label: string } {
  return Object.defineProperty({ ...rest }, 'label', { get: () => tCore(key), enumerable: true }) as T & { readonly label: string };
}
