import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

export function useData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(path));
  const reload = useCallback(() => {
    if (!path) { setLoading(false); return; }
    setLoading(true);
    return api(path).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [path]);
  // React effects must return nothing or a cleanup function, never a Promise.
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, reload, loading };
}
