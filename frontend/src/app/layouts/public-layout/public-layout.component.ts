import { tCore } from '../../core/i18n';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SiteDialogComponent } from '../../shared/components/site-dialog/site-dialog.component';
import { SiteHeaderComponent } from './components/site-header/site-header.component';
import { SiteFooterComponent } from './components/site-footer/site-footer.component';

@Component({
  selector: 'b-public-layout',
  imports: [RouterOutlet, SiteHeaderComponent, SiteFooterComponent, SiteDialogComponent],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayoutComponent {
  protected readonly tCore = tCore;
}
