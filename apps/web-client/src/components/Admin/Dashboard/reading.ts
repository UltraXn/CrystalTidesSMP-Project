import type { UseQueryResult } from '@tanstack/react-query';

/**
 * What a card knows about its source. Zero and an empty list are `ready`: `unavailable` means
 * that nothing measures it, and `error`, that it could not be read.
 */
export type Reading<T> = { state: 'ready'; value: T } | { state: 'unavailable' | 'error' };

/** `read` takes the part of the answer the card shows, or `null` if nothing measures it. */
export function toReading<Answer, T>(
  { data, isError }: Pick<UseQueryResult<Answer>, 'data' | 'isError'>,
  read: (answer: Answer) => T | null,
): Reading<T> {
  // Without data, the first load failed and is being asked again.
  if (isError || data === undefined) return { state: 'error' };
  const value = read(data);
  return value === null ? { state: 'unavailable' } : { state: 'ready', value };
}
