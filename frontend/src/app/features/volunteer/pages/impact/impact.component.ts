import { TableModule } from 'primeng/table';
import { TableEmptyComponent } from '../../../../shared/ui/table-empty/table-empty.component';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { BookingsService, Booking, formatDay } from '../../data-access/bookings.service';
import { impact } from '../../data-access/impact';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
@Component({
  imports: [TableModule, TableEmptyComponent, AppIconComponent],
  templateUrl: './impact.component.html',
  styleUrl: './impact.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImpactComponent {
  private api = inject(BookingsService);
  private rows = signal<Booking[]>([]);
  protected months = signal(6);
  protected state = signal('loading');
  protected expanded = signal(false);
  protected data = computed(() => impact(this.rows(), this.months()));
  protected date = formatDay;
  protected cards = [
    { label: 'Missions accomplies', icon: 'partnerships' },
    { label: 'Heures vérifiées', icon: 'charity' },
    { label: 'Lieux d’intervention', icon: 'pin' },
    { label: 'Jours de bénévolat', icon: 'volunteers' },
  ] as const;
  constructor() {
    this.load();
  }
  protected load() {
    this.state.set('loading');
    this.api.get().subscribe({
      next: (r) => {
        this.rows.set(r);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }
}
