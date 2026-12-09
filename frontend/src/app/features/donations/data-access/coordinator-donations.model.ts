import type { Person } from '../../../shared/ui/avatar-stack/avatar-stack.logic';
export type OfferState = 'IN_ATTESA' | 'ACCETTATA' | 'RIFIUTATA' | 'RITIRATA_STOCCATA' | 'DISTRIBUITA' | 'SCADUTA';

/** A donation as returned by GET /api/v1/donazioni?vista=coordinatore. */
export interface CoordinatorOffer {
  readonly id_donazione: number;
  readonly id_donatore: number;
  readonly nome_donatore: string | null;
  readonly id_punto: number | null;
  readonly id_punto_destinazione: number | null;
  readonly categoria: string;
  readonly deperibilita: string;
  readonly descrizione_prodotto: string | null;
  readonly quantita_kg: number;
  readonly data_ricezione: string;
  readonly data_scadenza: string | null;
  readonly stato: OfferState;
  readonly motivo_rifiuto?: string | null;
  readonly nota_rifiuto?: string | null;
}

export interface StockLine {
  readonly categoria: string;
  readonly disponibile_kg: number;
  readonly soglia_minima_kg: number;
  readonly mancante_kg: number;
  readonly in_scadenza_48h_kg: number;
  readonly stato_scorte: string;
}

/** A volunteer shift of the next 7 days at a point. */
export interface PointShift {
  readonly id_turno: number;
  readonly data_turno: string;
  readonly fascia_oraria: string;
  readonly mansione: string;
  readonly stato: 'COPERTO' | 'SCOPERTO';
  readonly volontario: string | null;
}

/** A pickup point as returned by GET /api/v1/punti-ritiro. */
export interface PickupPoint {
  readonly id_punto: number;
  readonly nome: string;
  readonly quartiere: string;
  readonly capacita_max_kg: number;
  readonly famiglie_assistite: number;
  readonly stock_kg: number;
  readonly in_arrivo_kg: number;
  readonly capacita_libera_kg: number;
  readonly giacenze: readonly StockLine[];
  readonly turni_7g: readonly PointShift[];
  readonly turni_7g_coperti: number;
  readonly turni_7g_scoperti: number;
  readonly distribuito_30g_kg: number;
  readonly beneficiari_30g: number;
  readonly pasti_30g: number;
  /** Display names of the coordinators linked to the point. */
  readonly referenti: readonly string[];
  /** Coordinators of the point and volunteers on its shifts around this week. */
  readonly equipe?: readonly Person[];
}

/** Where a donation is in the coordinator's workflow. */
export type Stage = 'review' | 'assign' | 'planned' | 'stored' | 'refused' | 'expired';

export interface RankedPoint {
  readonly point: PickupPoint;
  /** Kg still missing for the donation's category at this point. */
  readonly need: number;
  readonly fits: boolean;
  readonly current: boolean;
  readonly recommended: boolean;
}
