import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, startWith, switchMap } from 'rxjs';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { activity, alerts, locations, metrics, periods } from '../../data/dashboard.data';
interface Offer {
  id_donazione: string;
  descrizione_prodotto: string | null;
  categoria: string;
  quantita_kg: number;
  stato: string;
  id_punto: string | null;
}
@Component({
  imports: [RouterLink, AppIconComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  protected readonly locations = locations;
  protected readonly periods = periods;
  protected readonly point = signal('');
  protected readonly days = signal(7);
  protected readonly expiry = signal(false);
  protected readonly menu = signal(false);
  protected readonly cards = computed(() =>
    metrics.map((m, i) => ({
      ...m,
      value: activity
        .filter((a) => !this.point() || a.point === this.point())
        .reduce((sum, a) => sum + (this.days() === 1 ? a.today : a.week)[i], 0)
        .toLocaleString('fr-FR'),
    })),
  );
  protected readonly stock = computed(() =>
    alerts.filter((a) => !this.point() || a.point === this.point()),
  );
  protected readonly visible = computed(() =>
    this.stock().filter((a) => a.expiry === this.expiry()),
  );
  protected count(expiry: boolean) {
    return this.stock().filter((a) => a.expiry === expiry).length;
  }
  private readonly http = inject(HttpClient);
  protected readonly reload = new Subject<void>();
  protected readonly donations = toSignal(
    this.reload.pipe(
      startWith(undefined),
      switchMap(() =>
        this.http.get<Offer[]>('/api/v1/donazioni', { params: { vista: 'coordinatore' } }).pipe(
          map((rows) => ({
            rows: rows.filter((r) => !r.id_punto && ['ACCETTATA', 'IN_ATTESA'].includes(r.stato)),
            state: 'ready',
          })),
          catchError(() => of({ rows: [], state: 'error' })),
          startWith({ rows: [], state: 'loading' }),
        ),
      ),
    ),
    { initialValue: { rows: [] as Offer[], state: 'loading' } },
  );
  protected readonly productPhotos: Record<string, string> = {
    'Pasta e Cereali': 'meals',
    'Frutta e Verdura': 'crate',
    'Latticini e Formaggi': 'cheese',
    'Prodotti da Forno': 'bread',
    'Scatolame e Legumi': 'crate',
    'Prodotti Infanzia': 'milk',
  };
  protected jump(id: string) {
    this.menu.set(false);
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }
}
