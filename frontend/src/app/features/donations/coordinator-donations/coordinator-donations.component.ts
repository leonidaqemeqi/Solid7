import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, startWith, switchMap } from 'rxjs';
import { AppIconComponent } from '../../../shared/ui/app-icon/app-icon.component';

const labels = {
  IN_ATTESA: 'En attente',
  RITIRATA_STOCCATA: 'Réceptionné',
  DISTRIBUITA: 'Distribué',
  SCADUTA: 'Expiré',
} as const;
interface Offer {
  id_donazione: string;
  descrizione_prodotto: string | null;
  categoria: string;
  quantita_kg: number;
  stato: keyof typeof labels;
  id_punto_destinazione: string | null;
}
type View = { status: 'loading' | 'ready' | 'error'; offers: Offer[] };
@Component({
  imports: [ReactiveFormsModule, AppIconComponent],
  templateUrl: './coordinator-donations.component.html',
  styleUrl: './coordinator-donations.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoordinatorDonationsComponent {
  private readonly http = inject(HttpClient);
  protected readonly labels = labels;
  protected readonly options = Object.entries(labels);
  protected readonly form = inject(FormBuilder).nonNullable.group({ stato: '', point: '' });
  protected readonly refresh = new Subject<void>();
  private readonly loading: View = { status: 'loading', offers: [] };
  protected readonly view = toSignal(
    this.refresh.pipe(
      startWith(undefined),
      switchMap(() => {
        const { stato, point } = this.form.getRawValue();
        const params: Record<string, string> = { vista: 'coordinatore' };
        if (stato) params['stato'] = stato;
        if (point.trim()) params['id_punto_destinazione'] = point.trim();
        return this.http.get<Offer[]>('/api/v1/donazioni', { params }).pipe(
          map((offers): View => ({ status: 'ready', offers })),
          catchError(() => of<View>({ status: 'error', offers: [] })),
          startWith(this.loading),
        );
      }),
    ),
    { initialValue: this.loading },
  );
  protected reset() {
    this.form.reset();
    this.refresh.next();
  }
}
