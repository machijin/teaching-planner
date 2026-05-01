import { useEffect, useRef, useCallback } from "react";

// Returns a function that batches calls — collects state during a "stroke",
// then flushes it via the supplied flusher when the user stops painting.
// Used so we don't hit Supabase on every mousemove during a paint drag.
export function useDebouncedFlush(flusher, delay = 200) {
  const timer = useRef(null);
  const queueRef = useRef(null);

  const enqueue = useCallback((value) => {
    queueRef.current = value;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const v = queueRef.current;
      queueRef.current = null;
      flusher(v);
    }, delay);
  }, [flusher, delay]);

  const flushNow = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (queueRef.current !== null) {
      const v = queueRef.current;
      queueRef.current = null;
      flusher(v);
    }
  }, [flusher]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return { enqueue, flushNow };
}
