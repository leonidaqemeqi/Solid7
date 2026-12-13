import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { I18nService } from '../../../core/i18n/i18n.service';
import { tCore, type Lang } from '../../../core/i18n';
import { AppIconComponent } from '../app-icon/app-icon.component';

/** Round button next to the notifications: shows the language and opens the choice (Italiano, English, Français). */
@Component({
  selector: 'app-language-switcher',
  imports: [AppIconComponent],
  templateUrl: './language-switcher.component.html',
  styleUrl: './language-switcher.component.scss',
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'escape()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageSwitcherComponent {
  protected readonly i18n = inject(I18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');
  protected readonly t = tCore;
  protected readonly open = signal(false);
  protected readonly current = computed(() => this.i18n.languages.find((l) => l.code === this.i18n.lang())!);

  protected toggle() {
    this.open.update((v) => !v);
    if (this.open()) afterNextRender(() => this.items().find((b) => b.getAttribute('aria-checked') === 'true')?.focus(), { injector: this.injector });
  }

  protected choose(code: Lang) {
    this.i18n.use(code);
    this.open.set(false);
    this.trigger()?.nativeElement.focus();
  }

  protected key(event: KeyboardEvent) {
    const items = this.items();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const moves: Record<string, number> = { ArrowDown: (i + 1) % items.length, ArrowUp: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 };
    if (event.key in moves) {
      event.preventDefault();
      items[moves[event.key]]?.focus();
    } else if (event.key === 'Tab') this.open.set(false);
  }

  protected outside(event: Event) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }

  protected escape() {
    if (!this.open()) return;
    this.open.set(false);
    this.trigger()?.nativeElement.focus();
  }

  private items() {
    return Array.from(this.menu()?.nativeElement.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
  }
}
