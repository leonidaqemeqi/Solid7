import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

interface Donation {
  id_donazione: string;
  descrizione_prodotto: string;
  quantita_kg: number;
  stato: string;
}
@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './donation-page.component.html',
  styleUrl: './donation-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonationPageComponent {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly categories = [
    'Pasta e Cereali',
    'Frutta e Verdura',
    'Latticini e Formaggi',
    'Prodotti da Forno',
    'Scatolame e Legumi',
    'Prodotti Infanzia',
    'Beni Prima Necessità (Igiene)',
  ];
  protected readonly storage = [
    'Alta (Fresco)',
    'Immediata',
    'Lunga Conservazione',
    'Media Conservazione',
    'Non Deperibile',
  ];
  protected readonly form = this.fb.group({
    categoria: ['', Validators.required],
    deperibilita: ['', Validators.required],
    descrizione_prodotto: [
      inject(ActivatedRoute).snapshot.queryParamMap.get('collecte') ?? '',
      [Validators.required, Validators.pattern(/\S/), Validators.maxLength(250)],
    ],
    quantita_kg: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.001)]),
    data_scadenza: ['', Validators.required],
  });
  protected readonly status = signal('');
  protected readonly busy = signal(false);
  protected readonly history = signal<Donation[]>([]);
  protected readonly historyState = signal('Chargement…');
  constructor() {
    this.load();
  }
  protected load() {
    this.historyState.set('Chargement…');
    this.http.get<Donation[]>('/api/v1/donazioni').subscribe({
      next: (items) => {
        this.history.set(items);
        this.historyState.set(items.length ? '' : 'Aucune offre enregistrée.');
      },
      error: () => this.historyState.set('Historique indisponible.'),
    });
  }
  protected submit() {
    if (this.busy()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.status.set('Vérifiez les cinq champs avant de continuer.');
      return;
    }
    this.busy.set(true);
    this.status.set('Envoi en cours…');
    this.http.post('/api/v1/donazioni', this.form.getRawValue()).subscribe({
      next: () => {
        this.form.reset({ descrizione_prodotto: '' });
        this.status.set('Votre offre a été enregistrée.');
        this.busy.set(false);
        this.load();
      },
      error: () => {
        this.busy.set(false);
        this.status.set('Envoi impossible. Vérifiez vos données et réessayez.');
      },
    });
  }
}
