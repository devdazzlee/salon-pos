"use client";

import { useCallback, useState } from "react";

/** Tracks loading for a single async action (e.g. one button). */
export function useAsyncAction(initial = false) {
  const [loading, setLoading] = useState(initial);

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setLoading(true);
    try {
      return await fn();
    } finally {
      setLoading(false);
    }
  }, []);

  return { loading, setLoading, run };
}
