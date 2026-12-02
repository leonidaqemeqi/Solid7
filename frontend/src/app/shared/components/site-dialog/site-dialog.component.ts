import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DialogService } from '../../../core/services/dialog.service';
import { AppIconComponent } from '../../ui/app-icon/app-icon.component';

@Component({
  selector: 'b-dialog',
  imports: [AppIconComponent, RouterLink],
  templateUrl: './site-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteDialogComponent {
  protected readonly dialogs = inject(DialogService);
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');

  constructor() {
    afterRenderEffect(() => {
      const dialog = this.panel().nativeElement;
      if (this.dialogs.content()) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }

  protected dismissBackdrop(event: MouseEvent): void {
    if (event.target === this.panel().nativeElement) this.dialogs.close();
  }
}
