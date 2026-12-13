import { tVolunteering } from '../../volunteering.i18n';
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
  protected readonly tx = tVolunteering;
  private readonly api = inject(VolunteeringService);
  protected readonly stats = rxResource({ stream: () => this.api.stats() });
  protected readonly figures = computed(() => (this.stats.value() ? figures(this.stats.value()!) : []));
  protected readonly missions = computed(() => (this.stats.value() ? missionCards(this.stats.value()!) : []));
  /** Registration with the volunteer role chosen, then straight to the open missions. */
  protected readonly join = { path: accountPaths.register, query: { role: 'volunteer', returnUrl: accountPaths.missions } };
  protected readonly missionsPath = accountPaths.missions;
  protected readonly reasons = computed(() => [tVolunteering('vg.r1'), tVolunteering('vg.r2'), tVolunteering('vg.r3'), tVolunteering('vg.r4')]);
  protected readonly steps = [
    { icon: 'contact', get title() { return tVolunteering('vg.s1'); }, get text() { return tVolunteering('vg.x1'); } },
    { icon: 'volunteers', get title() { return tVolunteering('vg.s2'); }, get text() { return tVolunteering('vg.x2'); } },
    { icon: 'calendar', get title() { return tVolunteering('vg.s3'); }, get text() { return tVolunteering('vg.x3'); } },
    { icon: 'check', get title() { return tVolunteering('vg.s4'); }, get text() { return tVolunteering('vg.x4'); } },
  ] as const;
}
