import { expect, it } from 'vitest';
import { initialsOf } from './initials';

it('builds initials from the account name', () => {
  expect(initialsOf('Chiara Martini')).toBe('CM');
  expect(initialsOf('  giulia   anna   rossi ')).toBe('GA');
  expect(initialsOf('Madonna')).toBe('M');
  expect(initialsOf('   ')).toBe('?');
});
