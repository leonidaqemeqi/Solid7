import { expect, it } from 'vitest';
import { stackOf } from './avatar-stack.logic';

const people = ['Ada', 'Bea', 'Cid', 'Dan', 'Eva'].map((nome) => ({ nome }));

it('shows a few faces, then a +N bubble, and names everyone', () => {
  expect(stackOf(people.slice(0, 4), 4)).toMatchObject({ more: 0, sentence: 'Ada, Bea, Cid et Dan' });
  const s = stackOf(people, 4);
  expect(s.shown.map((p) => p.nome)).toEqual(['Ada', 'Bea', 'Cid']);
  expect(s.more).toBe(2);
  expect(stackOf(people.slice(0, 1), 4).sentence).toBe('Ada');
  expect(stackOf([], 4)).toMatchObject({ more: 0, sentence: '' });
});
