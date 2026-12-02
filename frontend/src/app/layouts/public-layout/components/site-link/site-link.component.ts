import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { sitePaths } from '../../../../core/config/site-paths';
import { DialogService } from '../../../../core/services/dialog.service';
import type { Destination } from '../../../../core/models/site-navigation.model';

@Component({
  selector: 'b-site-link',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './site-link.component.html',
  styleUrl: './site-link.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteLinkComponent {
  protected readonly dialogs = inject(DialogService);
  protected readonly sitePaths = sitePaths;
  readonly destination = input.required<Destination>();
  readonly active = input(false);
  readonly selected = output<void>();
}
