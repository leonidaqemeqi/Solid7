/** GET /api/v1/anti-gaspillage: need forecast and the kg that will expire before they are given out. */
export interface ForecastDay {
  readonly data: string;
  readonly kg: number;
}

export interface CategoryOutlook {
  readonly categoria: string;
  readonly stock_kg: number;
  readonly fabbisogno_giornaliero: number;
  readonly fabbisogno_orizzonte: number;
  /** null when nothing was given out in the last 28 days. */
  readonly giorni_copertura: number | null;
  readonly kg_a_rischio: number;
  readonly kg_scaduti: number;
  readonly carenza_prevista_kg: number;
  readonly previsione: readonly ForecastDay[];
}

export interface PointOutlook {
  readonly id_punto: number;
  readonly nome: string;
  readonly kg_a_rischio: number;
  readonly kg_scaduti: number;
  readonly categorie: readonly CategoryOutlook[];
}

export interface LotAtRisk {
  readonly id_punto: number;
  readonly nome_punto: string;
  readonly categoria: string;
  /** null for stock that no recorded donation explains. */
  readonly id_donazione: number | null;
  readonly prodotto: string | null;
  readonly scadenza: string;
  readonly kg_lotto: number;
  readonly kg_a_rischio: number;
  readonly data_rischio: string;
  readonly gia_scaduto: boolean;
}

export interface AntiWasteReport {
  readonly riferimento: string;
  readonly oggi: string;
  readonly dati_storici: boolean;
  readonly orizzonte: number;
  readonly metodo: { readonly finestra_giorni: number; readonly peso_giorno_settimana: number; readonly ordine: string };
  readonly totali: {
    readonly stock_kg: number;
    readonly kg_a_rischio: number;
    readonly kg_scaduti: number;
    readonly carenza_prevista_kg: number;
    readonly punti_a_rischio: number;
  };
  readonly punti: readonly PointOutlook[];
  readonly lotti_a_rischio: readonly LotAtRisk[];
}

/** GET /api/v1/anti-gaspillage/tendenze: learned forecast for the next months. */
export interface WeekPoint {
  /** Last day of the 7-day bucket. */
  readonly fine: string;
  readonly kg: number;
}

export interface WeekForecast extends WeekPoint {
  readonly min: number;
  readonly max: number;
}

export interface ModelSummary {
  readonly modello: 'holt' | 'media';
  readonly giorni_storico: number;
  readonly mae_holt?: number;
  readonly mae_media?: number;
  readonly motivo?: string;
  readonly alpha?: number;
  readonly beta?: number;
  readonly phi?: number;
}

export interface TrendSeries {
  readonly storico: readonly WeekPoint[];
  readonly previsione: readonly WeekForecast[];
  readonly metodo: ModelSummary;
}

export interface MonthOutlook {
  readonly mese: string;
  readonly dal: string;
  readonly al: string;
  readonly parziale: boolean;
  readonly fabbisogno: number;
  readonly fabbisogno_min: number;
  readonly fabbisogno_max: number;
  readonly apporti: number;
  readonly apporti_min: number;
  readonly apporti_max: number;
  readonly eccedenza: number;
}

export interface TrendsReport {
  readonly riferimento: string;
  readonly dati_storici: boolean;
  readonly categoria: string | null;
  readonly categorie: readonly string[];
  readonly dal: string | null;
  readonly fabbisogno: TrendSeries | null;
  readonly apporti: TrendSeries | null;
  readonly mesi: readonly MonthOutlook[];
}
