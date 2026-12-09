export type StepKey = 'offered' | 'accepted' | 'assigned' | 'collected' | 'distributed' | 'refused' | 'expired';

export interface JourneyStep {
  readonly key: StepKey;
  readonly state: 'done' | 'current' | 'todo';
  /** ISO date or UTC "YYYY-MM-DD HH:MM:SS"; null while the step is still to come. */
  readonly at: string | null;
  /** True when the exact time was not recorded and a nearby date stands in. */
  readonly approx: boolean;
  readonly by: string | null;
  readonly partial?: boolean;
}

export interface HouseholdDelivery {
  readonly data: string;
  readonly kg: number;
  readonly persone: number | null;
  readonly quartiere: string | null;
}

/** GET /api/v1/donazioni/{id}/percorso */
export interface DonationJourney {
  readonly id_donazione: number;
  readonly descrizione_prodotto: string | null;
  readonly categoria: string;
  readonly quantita_kg: number;
  readonly stato: string;
  readonly data_scadenza: string | null;
  readonly rifiuto?: { readonly motivo: string; readonly nota: string } | null;
  readonly punto: { readonly nome: string; readonly quartiere: string } | null;
  readonly steps: readonly JourneyStep[];
  readonly impatto: {
    readonly kg_distribuiti: number;
    readonly kg_in_stock: number;
    readonly famiglie: number;
    readonly persone: number;
    readonly pasti: number;
  };
  readonly distribuzioni: readonly HouseholdDelivery[];
}
