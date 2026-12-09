export type ShiftState = 'SCOPERTO' | 'COPERTO' | 'COMPLETATO' | 'ANNULLATO';

/** A shift as returned by GET /api/v1/turni and by every shift action. */
export interface PlannedShift {
  readonly id_turno: number;
  readonly id_punto: number;
  readonly nome_punto: string;
  readonly data_turno: string;
  readonly fascia_oraria: string;
  readonly ore_durata: number;
  readonly mansione: string;
  readonly stato: ShiftState;
  readonly id_volontario: number | null;
  readonly volontario: string | null;
  readonly volontario_foto?: string | null;
  readonly ore_verificate: number | null;
}

/** A volunteer as returned by GET /api/v1/coordinatore/volontari. */
export interface RosterVolunteer {
  readonly id_volontario: number;
  readonly nome: string;
  readonly citta: string | null;
  readonly avatar: string | null;
  readonly foto?: string | null;
  readonly iscritto_il: string | null;
  readonly turni_completati: number;
  readonly ore_verificate: number;
  readonly turni_futuri: number;
  readonly prossimo_turno: string | null;
  /** ISO weekdays the volunteer offers, 1 = Monday. */
  readonly giorni: readonly number[];
}

export interface NewShift {
  readonly id_punto: number;
  readonly data_turno: string;
  readonly fascia_oraria: string;
  readonly mansione: string;
  readonly id_volontario?: number;
}
