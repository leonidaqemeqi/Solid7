export interface Person {
  readonly nome: string;
  readonly foto?: string | null;
  readonly id?: number;
  readonly ruolo?: string;
}

/** The faces to draw (at most `max`), how many more there are, and a sentence naming everyone. */
export function stackOf(people: readonly Person[], max: number) {
  const shown = people.length > max ? people.slice(0, max - 1) : people;
  const names = people.map((p) => p.nome);
  const sentence = names.length <= 1 ? names.join('')
    : `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
  return { shown, more: people.length - shown.length, sentence };
}
