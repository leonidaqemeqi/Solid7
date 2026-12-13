import type { MessageKind, ReviewState } from '../../coordinator/data-access/ai-review.model';

/** Who wrote a chat message: the member (donor or volunteer) or the coordination team. */
export type ChatSide = 'UTENTE' | 'COORDINAMENTO';
export type ChatRole = 'donor' | 'volunteer';

export interface ChatMessage {
  readonly id: number;
  readonly lato: ChatSide;
  readonly autore: number;
  readonly autore_nome: string | null;
  /** Members' text is anonymised on the server: placeholders such as [NOME_OSCURATO]. */
  readonly testo: string;
  readonly inviato_il: string;
  readonly dati_oscurati: Record<string, number>;
  /** Coordinators only: the AI proposal created from this message. */
  readonly analisi?: {
    readonly tipo: Extract<MessageKind, 'email' | 'messaggio'>;
    readonly id: number;
    readonly intento: string | null;
    readonly stato: ReviewState | null;
  };
}

export interface MyChat {
  readonly id: number | null;
  readonly messaggi: ChatMessage[];
  readonly non_letti: number;
  readonly email_attiva: boolean;
}

export interface ChatPerson {
  readonly id: number;
  readonly nome: string | null;
  readonly ruolo: ChatRole;
  readonly avatar_url: string | null;
}

export interface ConversationSummary {
  readonly id: number;
  readonly utente: ChatPerson;
  readonly aggiornata_il: string;
  readonly non_letti: number;
  readonly ultimo: { readonly lato: ChatSide; readonly testo: string; readonly inviato_il: string } | null;
}

export interface ConversationList {
  readonly elementi: ConversationSummary[];
  readonly non_letti: number;
  readonly email_attiva: boolean;
}

export interface ConversationDetail extends ConversationSummary {
  readonly messaggi: ChatMessage[];
}
