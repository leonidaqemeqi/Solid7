import { tNews } from '../../news.i18n';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { sitePaths } from '../../../../core/config/site-paths';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { newsItems } from '../../data/news.data';
import { categoryLabel, eventTiming, frenchDate, related } from '../../data-access/news.logic';

/** One article or event (/actualites/:slug), with a not-found state for unknown addresses. */
@Component({
  selector: 'b-news-article',
  imports: [RouterLink, AppIconComponent],
  templateUrl: './news-article.component.html',
  styleUrl: './news-article.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewsArticleComponent {
  protected readonly tx = tNews;
  private readonly title = inject(Title);
  private readonly slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug'))));
  protected readonly item = computed(() => {
    const found = newsItems.find((n) => n.slug === this.slug()) ?? null;
    this.title.setTitle((found ? found.title + ' | ' : '') + tNews('nw.news') + ' | Buby Solidale');
    return found;
  });
  protected readonly more = computed(() => (this.item() ? related(newsItems, this.item()!) : []));
  protected readonly paths = sitePaths;
  protected readonly today = new Date().toISOString().slice(0, 10);
  protected readonly label = categoryLabel;
  protected readonly date = frenchDate;
  protected readonly timing = eventTiming;
}
