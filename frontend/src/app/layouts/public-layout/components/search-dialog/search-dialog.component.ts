import { tCore } from '../../../../core/i18n';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  signal,
  viewChild,
} from '@angular/core';
import { searchableDestinations } from '../../../../core/config/site-navigation';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SiteLinkComponent } from '../site-link/site-link.component';

const normalize = (value: string) =>
  value
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');

@Component({
  selector: 'b-search-dialog',
  imports: [AppIconComponent, SiteLinkComponent],
  templateUrl: './search-dialog.component.html',
  styleUrl: './search-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchDialogComponent {
  protected readonly tCore = tCore;
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  protected readonly query = signal('');
  protected readonly results = computed(() => {
    const query = normalize(this.query().trim());
    return searchableDestinations.filter((item) =>
      normalize(item.label + ' ' + (item.keywords ?? '')).includes(query),
    );
  });

  open(): void {
    this.query.set('');
    this.panel().nativeElement.showModal();
  }

  protected close(): void {
    this.panel().nativeElement.close();
  }

  protected backdrop(event: MouseEvent): void {
    if (event.target === this.panel().nativeElement) this.close();
  }
}
