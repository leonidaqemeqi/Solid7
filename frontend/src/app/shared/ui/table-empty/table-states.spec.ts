import { expect, it } from 'vitest';
import { isSkeleton, skeletonRows } from './table-states';

it('makes distinct placeholder rows', () => {
  const rows = skeletonRows(3);
  expect(rows.map((r) => r.__key)).toEqual([-1, -2, -3]);
  expect(rows.every(isSkeleton)).toBe(true);
  expect(isSkeleton({ id: 1 })).toBe(false);
  expect(isSkeleton(null)).toBe(false);
});
