import { computed, signal } from '@angular/core';
import { initialLang } from './i18n.logic';
import { LANGUAGES, type Lang } from './i18n.model';

export const STORAGE_KEY = 'buby.lang';

function saved(): string | null {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null; // storage blocked (private mode, sandbox)
  }
}

/**
 * The active language, one signal for the whole app. Templates and computed values that read it update by themselves
 * when it changes, OnPush components included. Change it through `I18nService.use()`, which also persists it.
 */
export const activeLang = signal<Lang>(initialLang(saved()));

/** BCP 47 locale for Intl formatting: it-IT, en-GB or fr-FR. */
export const activeLocale = computed(() => LANGUAGES[activeLang()].locale);

/** For plain functions (logic files, formatters): the current locale, reactive when read in a template or computed. */
export function locale(): string {
  return activeLocale();
}
