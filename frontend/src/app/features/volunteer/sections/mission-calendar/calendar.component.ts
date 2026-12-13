import { tVolunteer } from '../../volunteer.i18n';
import { locale } from '../../../../core/i18n';
import { Component, computed, input, output, signal } from '@angular/core';
@Component({
  selector: 'b-mission-calendar',
  templateUrl: './calendar.component.html',
  styleUrl: './calendar.component.scss',
})
export class CalendarComponent {
  protected readonly tx = tVolunteer;
  readonly days = input.required<string[]>();
  readonly selected = input('');
  readonly picked = output<string>();
  private offset = signal(0);
  protected month = computed(() => {
    const first = this.days()[0];
    const d = first ? new Date(first + 'T12:00:00') : new Date();
    return new Date(d.getFullYear(), d.getMonth() + this.offset(), 1);
  });
  protected title = computed(() =>
    new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(this.month()),
  );
  protected grid = computed(() => {
    const d = this.month(),
      n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return [
      ...Array((d.getDay() + 6) % 7).fill(null),
      ...Array.from({ length: n }, (_, i) => ({
        label: i + 1,
        key: [
          d.getFullYear(),
          String(d.getMonth() + 1).padStart(2, '0'),
          String(i + 1).padStart(2, '0'),
        ].join('-'),
      })),
    ] as ({ label: number; key: string } | null)[];
  });
  protected move(step: number) {
    this.offset.update((i) => i + step);
  }
}
