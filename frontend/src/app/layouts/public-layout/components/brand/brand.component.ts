import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'b-brand',
  imports: [RouterLink],
  templateUrl: './brand.component.html',
  host: { '[class.light]': 'light()' },
  styleUrl: './brand.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandComponent {
  readonly light = input(false);
}
