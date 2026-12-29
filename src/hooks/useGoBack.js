import { useNavigate } from 'react-router-dom';

/**
 * Back navigation that returns to the page the user actually came from, so the
 * list they left (with its search, filters and sorting) is restored instead of
 * a fixed route. Falls back to `fallback` when there is no in-app page behind
 * the current one, e.g. when a detail page was opened in a new tab.
 */
export default function useGoBack(fallback = '/') {
  const navigate = useNavigate();

  return () => {
    const idx = window.history.state?.idx;
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1);
    } else {
      navigate(fallback, { replace: true });
    }
  };
}