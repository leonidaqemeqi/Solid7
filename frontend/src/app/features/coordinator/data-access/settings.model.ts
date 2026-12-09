export interface ThresholdSetting {
  readonly categoria: string;
  readonly soglia_minima_kg: number;
  readonly disponibile_kg: number;
  /** False when the point has no stock row yet for the category (the default threshold applies). */
  readonly configurata: boolean;
}

export interface PointSetting {
  readonly id_punto: number;
  readonly nome: string;
  readonly quartiere: string;
  readonly capacita_max_kg: number;
  readonly stock_kg: number;
  readonly in_arrivo_kg: number;
  readonly soglie: readonly ThresholdSetting[];
}

/** GET /api/v1/impostazioni */
export interface CoordinatorSettings {
  readonly punti: readonly PointSetting[];
  readonly miei_punti: readonly number[];
  readonly soglia_predefinita_kg: number;
}

export interface PointDraft {
  readonly nome: string;
  readonly quartiere: string;
  readonly capacita_max_kg: number | null;
}

export interface SessionsInfo {
  readonly sessioni_attive: number;
  readonly altre_sessioni: number;
}
