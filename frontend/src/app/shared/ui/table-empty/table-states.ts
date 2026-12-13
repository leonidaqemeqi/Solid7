import { linkedSignal } from '@angular/core';
import { tCore } from '../../../core/i18n';

/** Paginator wording shared by every table, in the active language (PrimeNG fills the placeholders). */
export const pageReport = () => tCore('common.pageReport');

/** Placeholder rows shown, as skeletons, while a table loads for the first time. */
export const skeletonRows = (count: number) => Array.from({ length: count }, (_, i) => ({ __skeleton: true, __key: -1 - i }));

export const isSkeleton = (row: unknown): boolean => !!(row as { __skeleton?: boolean } | null)?.__skeleton;

/** The last value a resource delivered: keeps a table filled, under its loading mask, while the next page loads. */
export function keepLast<T>(res: { hasValue(): boolean; value(): T | undefined }) {
  return linkedSignal<T | undefined, T | undefined>({
    source: () => (res.hasValue() ? res.value() : undefined),
    computation: (value, previous) => value ?? previous?.value,
  });
}
