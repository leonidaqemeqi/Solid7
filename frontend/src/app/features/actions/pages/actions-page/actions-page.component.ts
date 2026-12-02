import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ActionsIntroComponent } from '../../components/actions-intro/actions-intro.component';
import { ActionCatalogComponent } from '../../components/action-catalog/action-catalog.component';
import { ActionResultsComponent } from '../../components/action-results/action-results.component';
@Component({
  selector: 'b-actions-page',
  imports: [ActionsIntroComponent, ActionCatalogComponent, ActionResultsComponent],
  templateUrl: './actions-page.component.html',
  styleUrl: './actions-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActionsPageComponent {}
