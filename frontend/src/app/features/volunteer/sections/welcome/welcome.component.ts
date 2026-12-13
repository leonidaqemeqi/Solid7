import { tVolunteer } from '../../volunteer.i18n';
import { ChangeDetectionStrategy, Component, input, signal, inject, computed } from '@angular/core';

@Component({
  selector: 'b-volunteer-welcome',
  imports: [],
  templateUrl: './welcome.component.html',
  styleUrl: './welcome.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomeComponent {
  protected readonly tx = tVolunteer;
  readonly first = input.required<string>();
  readonly full = input.required<string>();
}
