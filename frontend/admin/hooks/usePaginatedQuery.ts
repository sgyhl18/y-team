import React from 'react';
import type { PageData } from '../api';

interface UsePaginatedQueryResult<T> {
  data: T[];
  page: number;
  totalPages: number;
  totalElements: number;
  loading: boolean;
  error: string;
  setPage: (page: number) => void;
}

export function usePaginatedQuery<T>(
  fetcher: (page: number) => Promise<PageData<T>>,
  deps: React.DependencyList,
): UsePaginatedQueryResult<T> {
  const [data, setData] = React.useState<T[]>([]);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(0);
  const [totalElements, setTotalElements] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    setPage(1);
  }, deps);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetcher(page)
      .then((result) => {
        if (cancelled) return;
        setData(result.content ?? []);
        setTotalPages(result.totalPages ?? 0);
        setTotalElements(result.totalElements ?? 0);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setData([]);
        setTotalPages(0);
        setTotalElements(0);
        setError(err instanceof Error ? err.message : '加载失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, fetcher, ...deps]);

  return { data, page, totalPages, totalElements, loading, error, setPage };
}
