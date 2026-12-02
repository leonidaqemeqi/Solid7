import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DialogService } from '../../../../core/services/dialog.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { HeroMetricsComponent } from '../hero-metrics/hero-metrics.component';
import { heroHighlights, solidarityPillars } from '../../data/hero.data';
import { SolidarityPillarsComponent } from '../solidarity-pillars/solidarity-pillars.component';

@Component({
  selector: 'b-home-hero',
  imports: [RouterLink, AppIconComponent, HeroMetricsComponent, SolidarityPillarsComponent],
  templateUrl: './hero-section.component.html',
  styleUrls: ['./hero-section.component.scss', './_hero-gallery.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroSectionComponent {
  protected readonly dialogs = inject(DialogService);
  protected readonly highlights = heroHighlights;
  protected readonly pillars = solidarityPillars;

  protected playImpact(): void {
    this.dialogs.open({
      title: 'Voir notre impact',
      text: 'Notre mission en images : récupérer les surplus, les redistribuer à Torino et agir ensemble contre le gaspillage.',
      video: {
        source: 'media/notre-impact.webm',
        poster: 'images/hero-small.webp',
        captions: 'media/notre-impact.fr.vtt',
      },
      links: [{ label: 'Découvrir nos résultats', section: 'impact' }],
    });
  }
}
