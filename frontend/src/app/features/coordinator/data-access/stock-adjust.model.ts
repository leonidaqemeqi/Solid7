export type AdjustKind = 'sortie' | 'inventaire';

/** POST /api/v1/giacenze/rettifiche */
export interface StockAdjustment {
  readonly id_punto: number;
  readonly categoria: string;
  readonly tipo: AdjustKind;
  readonly kg: number;
  readonly motivo: string;
  readonly nota: string;
}

export interface AdjustResult {
  readonly id_rettifica: number;
  readonly prima_kg: number;
  readonly dopo_kg: number;
  readonly delta_kg: number;
}

/** GET /api/v1/giacenze/rettifiche */
export interface AdjustRecord extends AdjustResult {
  readonly id_punto: number;
  readonly punto: string;
  readonly categoria: string;
  readonly motivo: string;
  readonly motivo_label: string;
  readonly nota: string;
  readonly creata_il: string;
  readonly autore: string | null;
}
