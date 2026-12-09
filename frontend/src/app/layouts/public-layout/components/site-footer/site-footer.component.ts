import { sitePaths } from '../../../../core/config/site-paths';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DialogService } from '../../../../core/services/dialog.service';
import { ORGANIZATION } from '../../../../core/tokens/organization.token';
import { navigation } from '../../../../core/config/site-navigation';
import type { Destination, SiteDialog } from '../../../../core/models/site-navigation.model';
import { BrandComponent } from '../brand/brand.component';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SiteLinkComponent } from '../site-link/site-link.component';

@Component({
  selector: 'b-site-footer',
  imports: [BrandComponent, AppIconComponent, SiteLinkComponent],
  templateUrl: './site-footer.component.html',
  styleUrl: './site-footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooterComponent {
  protected readonly organization = inject(ORGANIZATION);
  protected readonly dialogs = inject(DialogService);
  protected readonly useful = [
    ...navigation.filter((item) => item.path !== sitePaths.volunteering && item.path !== sitePaths.contact),
    { label: 'Espace démo', path: sitePaths.demo },
  ];
  protected readonly opportunities: readonly {
    label: string;
    dialog: SiteDialog;
    image: string;
  }[] = [
    { label: 'Faire un don', dialog: 'donate', image: 'produce-card.webp' },
    { label: 'Devenir volontaire', dialog: 'volunteer', image: 'team.webp' },
  ];
  protected readonly participation: readonly Destination[] = [
    { label: 'Devenir partenaire', dialog: 'partner' },
    { label: 'Points de retrait', dialog: 'contact' },
  ];
  protected readonly socials = [
    { icon: 'facebook' },
    { icon: 'instagram' },
    { icon: 'linkedin' },
    { icon: 'youtube' },
  ] as const;
}
