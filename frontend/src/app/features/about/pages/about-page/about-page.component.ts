import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AboutIntroComponent } from '../../components/about-intro/about-intro.component';
import { AboutMissionComponent } from '../../components/about-mission/about-mission.component';
import { AboutImpactComponent } from '../../components/about-impact/about-impact.component';
import { AboutValuesComponent } from '../../components/about-values/about-values.component';
import { AboutTeamComponent } from '../../components/about-team/about-team.component';

@Component({
  selector: 'b-about-page',
  imports: [
    AboutIntroComponent,
    AboutMissionComponent,
    AboutImpactComponent,
    AboutValuesComponent,
    AboutTeamComponent,
  ],
  templateUrl: './about-page.component.html',
  styleUrl: './about-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPageComponent {}
