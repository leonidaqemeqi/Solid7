/** Languages of the platform. Italian is the main language: the default and the fallback for any missing text. */
export const LANGUAGES = {
  it: { label: 'Italiano', short: 'IT', locale: 'it-IT' },
  en: { label: 'English', short: 'EN', locale: 'en-GB' },
  fr: { label: 'Français', short: 'FR', locale: 'fr-FR' },
} as const;

export type Lang = keyof typeof LANGUAGES;
export const DEFAULT_LANG: Lang = 'it';
export const LANG_CODES = Object.keys(LANGUAGES) as Lang[];

/** A dictionary tree: nested objects whose leaves are strings. `{name}` marks a parameter. */
export interface Tree {
  readonly [key: string]: string | Tree;
}

/** Same keys as the Italian tree, any text: English and French must cover every Italian key. */
export type Shape<T> = { readonly [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };

/** Every dot path to a leaf, e.g. `'header.profile'`: keys are checked at compile time. */
export type Paths<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Paths<T[K], `${P}${K}.`>;
}[keyof T & string];

export type Params = Readonly<Record<string, string | number>>;

export interface Dictionary<T extends Tree> {
  readonly it: T;
  readonly en: Shape<T>;
  readonly fr: Shape<T>;
}

/**
 * Declare the text of one area (the core, or one feature) in the three languages. Italian is written first and is the
 * source of truth; the compiler rejects an English or French tree that misses a key or adds one.
 */
export function defineDictionary<T extends Tree>(it: T, rest: { en: Shape<T>; fr: Shape<T> }): Dictionary<T> {
  return { it, en: rest.en, fr: rest.fr };
}
