import { useEffect, useState, useCallback, useRef, useContext } from "react";
import { AppContext } from "../layouts/context";
import { api } from "../services/api";
export function useData<T = any>(path: string, poll = false) {
  const { revision } = useContext(AppContext);
  const previous = useRef(path);
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      setData(await api<T>(path));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    let alive = true;
    if (previous.current !== path) {
      setLoading(true);
      setData(null);
      previous.current = path;
    }
    setError("");
    api<T>(path)
      .then((value) => {
        if (alive) setData(value);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [path, revision]);
  useEffect(() => {
    if (!poll) return;
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
  }, [poll, refresh]);
  return { data, error, loading, refresh };
}
