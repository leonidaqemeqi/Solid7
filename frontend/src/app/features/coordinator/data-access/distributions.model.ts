/** A distribution line as returned by GET /api/v1/distribuzioni (one category given to one household). */
export interface DistributionRow {
  readonly id_distribuzione: number;
  readonly id_punto: number;
  readonly nome_punto: string;
  readonly id_beneficiario_anonimo: number;
  readonly fascia_eta: string | null;
  readonly componenti_nucleo: number | null;
  readonly quartiere_residenza: string | null;
  readonly categoria: string;
  readonly data_distribuzione: string;
  readonly kg_distribuiti: number;
  readonly pasti_equivalenti: number;
}

/** An anonymous household: no name, only an ID, an age band, a size and a district. */
export interface Household {
  readonly id_beneficiario_anonimo: number;
  readonly fascia_eta: string | null;
  readonly componenti_nucleo: number | null;
  readonly quartiere_residenza: string | null;
  readonly ultima_distribuzione: string | null;
}

export interface NewDistribution {
  readonly id_punto: number;
  readonly id_beneficiario_anonimo?: number;
  readonly nuovo_beneficiario?: { componenti_nucleo: number; fascia_eta?: string; quartiere_residenza?: string };
  readonly righe: readonly { categoria: string; kg_distribuiti: number }[];
}

export interface DistributionResult {
  readonly id_beneficiario_anonimo: number;
  readonly id_distribuzioni: readonly number[];
  readonly kg_distribuiti: number;
  readonly pasti_equivalenti: number;
}
