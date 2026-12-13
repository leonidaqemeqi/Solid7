import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject } from '@angular/core';
import { PrimeNG } from 'primeng/config';
import { coreText } from './core.i18n';
import { LANGUAGES, LANG_CODES, type Lang } from './i18n.model';
import { STORAGE_KEY, activeLang, activeLocale } from './i18n.state';

/**
 * Owns the active language: switching, remembering the choice, and keeping the page in step (`<html lang>`, PrimeNG
 * widget text, the tab title). Text itself is read through `translator()` / `tCore()`, which need no injection.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  private readonly primeng = inject(PrimeNG);

  readonly lang = activeLang.asReadonly();
  readonly locale = activeLocale;
  readonly languages = LANG_CODES.map((code) => ({ code, ...LANGUAGES[code] }));

  constructor() {
    effect(() => {
      const lang = activeLang();
      this.document.documentElement.lang = lang;
      this.primeng.setTranslation({ ...coreText[lang].primeng });
    });
  }

  use(lang: Lang) {
    activeLang.set(lang);
    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
  }
}
