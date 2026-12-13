/** Communications read by the AI and reviewed by a coordinator (GET/POST /api/v1/comunicazioni). */
export type MessageKind = 'email' | 'messaggio' | 'nota';
export type ReviewState = 'DA_VALIDARE' | 'APPROVATA' | 'RIFIUTATA';
export type Urgency = 'BASSA' | 'NORMALE' | 'MEDIA' | 'ALTA';

/** Fields the reviewer can check and correct. Which ones apply depends on the kind (see FIELDS_BY_KIND). */
export interface ExtractedFields {
  intento: string;
  categorie?: string[];
  kg_totale?: number | null;
  scadenza?: string | null;
  urgenza?: Urgency;
  punti: number[];
  data_turno?: string | null;
  dalle?: string | null;
  alle?: string | null;
  ritardo_minuti?: number | null;
  famiglie?: number | null;
}

export interface Proposal extends ExtractedFields {
  segnali: string[];
  kg_per_categoria?: Record<string, number>;
  scadenza_precisione?: 'giorno' | 'mese' | 'anno' | null;
  motivi_urgenza?: string[];
  ritiro?: { dalle: string | null; alle: string | null } | null;
  confidenza: number;
  controlli: string[];
  azione_proposta: string;
  versione: string;
}

export interface Analysis {
  esito: 'OK' | 'ERRORE';
  errore: string | null;
  versione: string;
  analizzata_il: string;
  confidenza: number | null;
  proposta: Proposal | null;
  dati_oscurati: Record<string, number>;
}

export interface ReviewRecord {
  decisione: 'APPROVATA' | 'RIFIUTATA';
  correzioni: Record<string, { da: unknown; a: unknown }>;
  motivo: string | null;
  revisore: string;
  revisionata_il: string;
}

export interface Communication {
  tipo: MessageKind;
  id: number;
  data: string;
  origine: {
    mittente?: string | null;
    oggetto?: string | null;
    canale?: string | null;
    id_volontario?: number;
    id_punto?: number;
    nome_punto?: string | null;
    operatore?: string | null;
  };
  testo: string;
  stato: ReviewState;
  data_validazione: string | null;
  validato: (ExtractedFields & Record<string, unknown>) | null;
  analisi: Analysis | null;
  revisioni?: ReviewRecord[];
}

export interface CommunicationList {
  elementi: Communication[];
  conteggi: Record<ReviewState, number>;
  punti: { id_punto: number; nome: string }[];
}

export interface NewCommunication {
  tipo: MessageKind;
  testo: string;
  oggetto?: string;
  mittente?: string;
  canale?: string;
  id_volontario?: number;
  id_punto?: number;
}

export interface ReviewDecision {
  decisione: 'APPROVATA' | 'RIFIUTATA';
  correzioni?: Partial<ExtractedFields>;
  motivo?: string;
}
