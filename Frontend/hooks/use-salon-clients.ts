"use client";

import { useCallback, useEffect, useState } from "react";
import { salonApi, unwrapList } from "@/lib/salon-api";

export type SalonClientOption = {
  id: string;
  name: string | null;
  phone_number?: string | null;
  mobile_number?: string | null;
  email?: string | null;
};

let clientsCache: SalonClientOption[] | null = null;
let inflight: Promise<SalonClientOption[]> | null = null;

export function invalidateSalonClientsCache() {
  clientsCache = null;
  inflight = null;
}

export async function fetchAllSalonClients(force = false): Promise<SalonClientOption[]> {
  if (!force && clientsCache) return clientsCache;
  if (!force && inflight) return inflight;

  inflight = salonApi
    .listClients({ limit: 500 })
    .then((res) => {
      const list = unwrapList<SalonClientOption>(res);
      clientsCache = list;
      return list;
    })
    .catch(() => {
      clientsCache = [];
      return [];
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/** Loads and caches all salon clients for comboboxes (shared across forms). */
export function useSalonClients(refreshToken = 0) {
  const [clients, setClients] = useState<SalonClientOption[]>(clientsCache ?? []);
  const [loading, setLoading] = useState(!clientsCache);

  const reload = useCallback(async (force = true) => {
    setLoading(true);
    try {
      const list = await fetchAllSalonClients(force);
      setClients(list);
    } catch {
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchAllSalonClients(refreshToken > 0).then((list) => {
      if (!cancelled) {
        setClients(list);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [refreshToken]);

  return { clients, loading, reload };
}
