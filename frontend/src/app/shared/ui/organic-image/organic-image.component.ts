import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'b-organic-image',
  templateUrl: './organic-image.component.html',
  host: {
    class: 'photo-organic',
    '[class.right]': 'backing() === "right"',
    '[class.wide]': 'shape() === "wide"',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganicImageComponent {
  readonly src = input.required<string>();
  readonly alt = input.required<string>();
  readonly width = input.required<number>();
  readonly height = input.required<number>();
  readonly backing = input<'left' | 'right'>('left');
  readonly shape = input<'soft' | 'wide'>('soft');
}
