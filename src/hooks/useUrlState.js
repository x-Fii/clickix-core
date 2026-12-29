import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * State kept in the URL query string, so a list keeps its search, filters and
 * view when the user opens a record and comes back with the browser or in-app
 * back button. Writes replace the current history entry instead of adding one.
 */
export default function useUrlState(key, fallback = '') {
  const [searchParams, setSearchParams] = useSearchParams();
  const value = searchParams.get(key) ?? fallback;

  const setValue = useCallback(
    (next) => {
      setSearchParams((prev) => {
        const params = new URLSearchParams(prev);
        const resolved = typeof next === 'function' ? next(params.get(key) ?? fallback) : next;
        if (resolved === fallback || resolved === '' || resolved === null || resolved === undefined) {
          params.delete(key);
        } else {
          params.set(key, String(resolved));
        }
        return params;
      }, { replace: true });
    },
    [key, fallback, setSearchParams],
  );

  return [value, setValue];
}