import { Injectable, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { type RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { tCore } from './index';
import type { CoreKey } from './core.i18n';

/**
 * Route titles are keys of `coreText.titles` (e.g. `title: 'antiWaste'`); the tab title follows the language.
 * A title that is not a key is shown as written.
 */
@Injectable({ providedIn: 'root' })
export class I18nTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly current = signal<string | undefined>(undefined);

  constructor() {
    super();
    effect(() => {
      const key = this.current();
      if (key === undefined) return;
      const page = tCore(`titles.${key}` as CoreKey);
      this.title.setTitle(page === `titles.${key}` ? key : tCore('titles.suffix', { page }));
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot) {
    this.current.set(this.buildTitle(snapshot) ?? 'Buby Solidale');
  }
}
