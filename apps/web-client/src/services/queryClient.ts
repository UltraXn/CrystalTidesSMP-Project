import { MutationCache, QueryCache, QueryClient, type Query } from '@tanstack/react-query';
import { API_ERROR_CODES, ApiError } from './apiError';

/** `meta` of the queries that hold data only the panel may show. */
export const ADMIN_QUERY_META = { scope: 'admin' } as const;

/** First part of the key of the access itself, which every other panel query depends on. */
export const ADMIN_ACCESS_KEY = 'admin-access';

const isAccessQuery = (query: Query): boolean => query.queryKey[0] === ADMIN_ACCESS_KEY;

const isAdminQuery = (query: Query): boolean => query.meta?.scope === ADMIN_QUERY_META.scope;

/** The session or the second factor is no longer valid, whatever was asked for. */
const isSessionLost = (error: unknown): boolean =>
  error instanceof ApiError &&
  (error.status === 401 ||
    error.code === API_ERROR_CODES.SECOND_FACTOR_REQUIRED ||
    error.code === API_ERROR_CODES.ENROLMENT_REQUIRED);

/**
 * A role denial alone is not a loss: each role sees different sections. It is one when
 * the query had data, because then the same person could read it before.
 */
const isAccessLost = (error: unknown, query: Query<unknown, unknown>): boolean =>
  isSessionLost(error) ||
  (error instanceof ApiError &&
    error.code === API_ERROR_CODES.INSUFFICIENT_PERMISSIONS &&
    query.state.data !== undefined);

/**
 * Cancels what the panel was loading and drops what it had, the access included, so the
 * gate closes with this error. It never refetches: that could loop.
 */
export function purgeAdminData(queryClient: QueryClient, error: Error): void {
  for (const query of queryClient.getQueryCache().findAll({ predicate: isAdminQuery })) {
    void query.cancel({ revert: true });
    if (query.getObserversCount() === 0) {
      queryClient.getQueryCache().remove(query);
    } else if (query.state.data !== undefined) {
      query.setState({ data: undefined, dataUpdatedAt: 0, error, status: 'error' });
    }
  }
}

const MAX_RETRIES = 1;

/** Repeating a request cannot fix a 4xx or an answer meant for another session. */
const shouldRetry = (failureCount: number, error: Error): boolean => {
  if (failureCount >= MAX_RETRIES) return false;
  if (!(error instanceof ApiError)) return true;
  const isClientError = error.status >= 400 && error.status < 500;
  return !isClientError && error.code !== API_ERROR_CODES.SESSION_CHANGED;
};

export function createAppQueryClient(): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (isAccessQuery(query as Query)) {
          // Not even a network failure leaves the panel open: nobody confirmed the access.
          purgeAdminData(queryClient, error);
        } else if (isAdminQuery(query as Query) && isAccessLost(error, query)) {
          purgeAdminData(queryClient, error);
          // One section was taken away, maybe not all of them: ask what is left.
          if (!isSessionLost(error)) {
            void queryClient.resetQueries({ queryKey: [ADMIN_ACCESS_KEY] });
          }
        }
      },
    }),
    mutationCache: new MutationCache({
      onError: (error) => {
        if (isSessionLost(error)) purgeAdminData(queryClient, error);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5 minutes
        retry: shouldRetry,
      },
    },
  });
  return queryClient;
}
