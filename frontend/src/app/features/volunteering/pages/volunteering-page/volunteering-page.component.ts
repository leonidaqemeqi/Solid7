import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { accountPaths } from '../../../../core/config/site-paths';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { OrganicImageComponent } from '../../../../shared/ui/organic-image/organic-image.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { SiteHeroComponent } from '../../../../shared/ui/site-hero/site-hero.component';
import { figures, missionCards } from '../../data-access/volunteering.logic';
import { VolunteeringService } from '../../data-access/volunteering.service';

/** Public « Bénévoles » page (reference 04). Figures and missions come from GET /api/v1/public/benevolat. */
@Component({
  selector: 'b-volunteering-page',
  imports: [RouterLink, AppIconComponent, OrganicImageComponent, SectionBadgeComponent, SiteHeroComponent],
  templateUrl: './volunteering-page.component.html',
  styleUrl: './volunteering-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VolunteeringPageComponent {
  private readonly api = inject(VolunteeringService);
  protected readonly stats = rxResource({ stream: () => this.api.stats() });
  protected readonly figures = computed(() => (this.stats.value() ? figures(this.stats.value()!) : []));
  protected readonly missions = computed(() => (this.stats.value() ? missionCards(this.stats.value()!) : []));
  /** Registration with the volunteer role chosen, then straight to the open missions. */
  protected readonly join = { path: accountPaths.register, query: { role: 'volunteer', returnUrl: accountPaths.missions } };
  protected readonly missionsPath = accountPaths.missions;
  protected readonly reasons = [
    'Agir concrètement contre le gaspillage',
    'Soutenir les personnes vulnérables',
    'Vivre une expérience humaine enrichissante',
    'Faire partie d’une communauté engagée',
  ];
  protected readonly steps = [
    { icon: 'contact', title: 'Je m’inscris', text: 'en ligne' },
    { icon: 'volunteers', title: 'Je choisis', text: 'une mission' },
    { icon: 'calendar', title: 'Je planifie', text: 'mes disponibilités' },
    { icon: 'check', title: 'Je m’engage', text: 'sur le terrain' },
  ] as const;
}
