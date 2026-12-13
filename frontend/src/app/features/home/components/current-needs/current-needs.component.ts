import { tHome } from '../../home.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, startWith, switchMap } from 'rxjs';
import { DialogService } from '../../../../core/services/dialog.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { weeklyNeeds } from '../../data/weekly-needs.data';
import { NeedCardComponent } from '../need-card/need-card.component';

@Component({
  selector: 'b-current-needs',
  host: { '(window:focus)': 'refresh.next()' },
  imports: [AppIconComponent, NeedCardComponent, SectionBadgeComponent],
  templateUrl: './current-needs.component.html',
  styleUrl: './current-needs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CurrentNeedsComponent {
  protected readonly tx = tHome;
  protected readonly dialogs = inject(DialogService);
  private readonly http = inject(HttpClient);
  protected readonly refresh = new Subject<void>();
  private readonly totals = toSignal(
    this.refresh.pipe(
      startWith(undefined),
      switchMap(() =>
        this.http
          .get<Record<string, number>>('/api/v1/besoins/progres')
          .pipe(catchError(() => EMPTY)),
      ),
    ),
    { initialValue: {} as Record<string, number> },
  );
  protected readonly needs = computed(() =>
    weeklyNeeds.map((need) => ({
      ...need,
      current: Number(
        (
          need.current + need.categories.reduce((sum, c) => sum + (this.totals()[c] ?? 0), 0)
        ).toFixed(3),
      ),
    })),
  );
  protected readonly active = signal(0);
  protected readonly orderedNeeds = computed(() => {
    const start = this.active();
    return [...this.needs().slice(start), ...this.needs().slice(0, start)];
  });

  protected move(step: number): void {
    this.active.update((index) => (index + step + this.needs().length) % this.needs().length);
  }

  protected showNeeds(): void {
    const remaining = this.needs()
      .map(
        (need) =>
          tHome('nd.remaining', { area: need.area, n: Math.max(0, need.target - need.current), unit: need.unit, title: need.title }),
      )
      .join(' · ');
    this.dialogs.open({
      title: tHome('nd.weekTitle'),
      text: tHome('nd.example', { list: remaining }),
      links: [{ get label() { return tHome('nd.back'); }, section: 'needs' }],
    });
  }
}
