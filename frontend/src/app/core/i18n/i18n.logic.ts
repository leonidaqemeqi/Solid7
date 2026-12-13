import { DEFAULT_LANG, LANGUAGES, type Lang, type Params, type Tree } from './i18n.model';

/** The text at a dot path, or undefined when the path does not lead to a string. */
export function resolve(tree: Tree, path: string): string | undefined {
  let node: string | Tree | undefined = tree;
  for (const part of path.split('.')) {
    if (node === undefined || typeof node === 'string') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/** Replace `{name}` with params.name; numbers are formatted for the locale. Unknown parameters are left visible. */
export function interpolate(text: string, params: Params | undefined, locale: string): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) return match;
    return typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : value;
  });
}

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && value in LANGUAGES;
}

/**
 * The language to start with: the one the person chose before, else the platform's main language (Italian). The
 * browser language is not used on purpose: the association works in Italian first.
 */
export function initialLang(saved: string | null): Lang {
  return isLang(saved) ? saved : DEFAULT_LANG;
}
