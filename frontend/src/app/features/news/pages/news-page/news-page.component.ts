import { tNews } from '../../news.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ORGANIZATION } from '../../../../core/tokens/organization.token';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { SiteHeroComponent } from '../../../../shared/ui/site-hero/site-hero.component';
import { newsItems } from '../../data/news.data';
import { CATEGORIES, categoryLabel, eventTiming, frenchDate, newsPage } from '../../data-access/news.logic';

/** Public « Actualités » listing (reference 05): category filter and page live in the address (?categorie=&page=). */
@Component({
  selector: 'b-news-page',
  imports: [RouterLink, ReactiveFormsModule, AppIconComponent, SectionBadgeComponent, SiteHeroComponent],
  templateUrl: './news-page.component.html',
  styleUrl: './news-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewsPageComponent {
  protected readonly tx = tNews;
  private readonly router = inject(Router);
  private readonly organization = inject(ORGANIZATION);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  protected readonly categories = CATEGORIES;
  protected readonly category = computed(() => {
    const c = this.query().get('categorie') ?? 'tous';
    return CATEGORIES.some((x) => x.id === c) ? c : 'tous';
  });
  protected readonly view = computed(() => newsPage(newsItems, this.category(), Number(this.query().get('page')) || 1));
  protected readonly pageNumbers = computed(() => Array.from({ length: this.view().pages }, (_, i) => i + 1));
  protected readonly today = new Date().toISOString().slice(0, 10);
  protected readonly label = categoryLabel;
  protected readonly date = frenchDate;
  protected readonly timing = eventTiming;

  protected readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });
  protected readonly subscribed = signal(false);

  protected go(categorie: string, page = 1) {
    void this.router.navigate([], { queryParams: { categorie: categorie === 'tous' ? null : categorie, page: page > 1 ? page : null } });
  }

  /** No mailing-list service yet: the request opens in the visitor's e-mail app, and the page says so. */
  protected subscribe() {
    if (this.email.invalid) return this.email.markAsTouched();
    const body = encodeURIComponent(tNews('nw.mailBody', { email: this.email.value }).replace(/\\n/g, '\n'));
    window.location.href = `mailto:${this.organization.email}?subject=${encodeURIComponent(tNews('nw.mailSubject'))}&body=${body}`;
    this.subscribed.set(true);
  }
}
