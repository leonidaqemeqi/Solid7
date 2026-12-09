export interface ImpactTotals {
  readonly kg_recuperati_totali: number;
  readonly pasti_equivalenti_distribuiti: number;
  readonly famiglie_beneficiarie_attive: number;
  readonly ore_volontariato_completate: number;
  readonly kg_distribuiti: number;
  readonly co2_evitata_kg: number;
  readonly donatori_attivi: number;
  readonly donazioni_accettate: number;
  readonly distribuzioni: number;
  readonly volontari_attivi: number;
}

export interface StockAlert {
  readonly id_giacenza: number;
  readonly id_punto: number;
  readonly nome_punto: string;
  readonly categoria: string;
  readonly stato_scorte: 'CARENZA' | 'RISCHIO_SPRECO';
  readonly quantita_disponibile_kg: number;
  readonly soglia_minima_kg: number;
  readonly kg_in_scadenza_48h: number;
}

export interface CategoryFlow {
  readonly categoria: string;
  readonly kg_recuperati: number;
  readonly kg_distribuiti: number;
}

export interface PointImpact {
  readonly id_punto: number;
  readonly nome: string;
  readonly kg_recuperati: number;
  readonly kg_distribuiti: number;
  readonly pasti: number;
  readonly famiglie: number;
  readonly ore: number;
}

export interface WeekFlow {
  /** Monday of the week (ISO date). */
  readonly settimana: string;
  readonly kg_recuperati: number;
  readonly kg_distribuiti: number;
}

/** GET /api/v1/kpi */
export interface ImpactReport {
  readonly periodo: { readonly dal: string; readonly al: string; readonly giorni: number };
  readonly kpi_impatto: ImpactTotals;
  readonly periodo_precedente: ImpactTotals;
  readonly alert_scorte: readonly StockAlert[];
  readonly per_categoria: readonly CategoryFlow[];
  readonly per_punto: readonly PointImpact[];
  readonly andamento: readonly WeekFlow[];
  readonly fattori: { readonly co2_per_kg: number; readonly pasti_per_kg: number };
}
