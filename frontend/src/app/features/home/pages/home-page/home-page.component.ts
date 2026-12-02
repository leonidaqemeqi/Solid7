import { EventsSectionComponent } from '../../components/events-section/events-section.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommunitySectionComponent } from '../../components/community-section/community-section.component';
import { CurrentNeedsComponent } from '../../components/current-needs/current-needs.component';
import { HeroSectionComponent } from '../../components/hero-section/hero-section.component';
import { ImpactSectionComponent } from '../../components/impact-section/impact-section.component';
import { AboutSectionComponent } from '../../components/about-section/about-section.component';

@Component({
  selector: 'b-home-page',
  imports: [
    HeroSectionComponent,
    AboutSectionComponent,
    ImpactSectionComponent,
    CurrentNeedsComponent,
    CommunitySectionComponent,
    EventsSectionComponent,
  ],
  templateUrl: './home-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePageComponent {}
