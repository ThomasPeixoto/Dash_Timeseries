import { useEffect, useState } from 'react';

const jsonCache = new Map<string, Promise<unknown>>();

export async function fetchJson<T>(relativePath: string): Promise<T> {
  const base = import.meta.env.BASE_URL || './';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = relativePath.replace(/^\/+/, '');
  const url = `${cleanBase}${cleanRel}`;

  if (!jsonCache.has(url)) {
    const promise = fetch(url).then((res) => {
      if (!res.ok) {
        throw new Error(`Failed to load ${url}: HTTP ${res.status}`);
      }
      return res.json();
    });
    jsonCache.set(url, promise);
  }
  return jsonCache.get(url) as Promise<T>;
}

export function useJsonData<T>(relativePath: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(relativePath));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!relativePath) {
      setData(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchJson<T>(relativePath)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [relativePath]);

  return { data, loading, error };
}

