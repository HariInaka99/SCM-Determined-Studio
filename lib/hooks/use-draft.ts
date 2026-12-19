"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { z } from "zod";

export const DRAFT_KEY_PREFIX = "ds:draft:";
export const DRAFT_SAVE_DELAY_MS = 1000;

export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type DraftStatus = "idle" | "pending" | "saved" | "unavailable";

export function draftStorageKey(key: string): string {
  return `${DRAFT_KEY_PREFIX}${key}`;
}

export function readDraft<T>(key: string, schema: z.ZodType<T>, storage: DraftStorage): T | null {
  let raw: string | null = null;
  try {
    raw = storage.getItem(draftStorageKey(key));
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const parsed = schema.safeParse(JSON.parse(raw) as unknown);
    if (parsed.success) return parsed.data;
    return null;
  } catch {
    return null;
  }
}

export function writeDraft<T>(key: string, value: T, storage: DraftStorage): boolean {
  try {
    storage.setItem(draftStorageKey(key), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeDraft(key: string, storage: DraftStorage): boolean {
  try {
    storage.removeItem(draftStorageKey(key));
    return true;
  } catch {
    return false;
  }
}

export type DraftSaver = {
  schedule: (value: unknown) => void;
  cancel: () => void;
};

// Penjadwal tulis sederhana agar jeda 1 detik tanpa tindakan dapat diuji terpisah dari React.
export function createDraftSaver(options: {
  key: string;
  storage: DraftStorage;
  delayMs?: number;
  onStatus?: (status: DraftStatus) => void;
}): DraftSaver {
  const delayMs = options.delayMs ?? DRAFT_SAVE_DELAY_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function cancel() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  return {
    schedule(value: unknown) {
      cancel();
      timer = setTimeout(() => {
        timer = null;
        const ok = writeDraft(options.key, value, options.storage);
        options.onStatus?.(ok ? "saved" : "unavailable");
      }, delayMs);
    },
    cancel,
  };
}

function getBrowserStorage(): DraftStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function subscribeNoop(): () => void {
  return () => {};
}

export type UseDraftOptions<T> = {
  key: string;
  schema: z.ZodType<T>;
  initial: T;
  delayMs?: number;
};

export type UseDraftResult<T> = {
  value: T;
  setValue: (updater: T | ((previous: T) => T)) => void;
  pendingDraft: T | null;
  status: DraftStatus;
  savedAt: string | null;
  hydrated: boolean;
  restoreDraft: () => void;
  discardDraft: () => void;
  clearDraft: () => void;
};

export function useDraft<T>({
  key,
  schema,
  initial,
  delayMs = DRAFT_SAVE_DELAY_MS,
}: UseDraftOptions<T>): UseDraftResult<T> {
  const hydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [value, setValueState] = useState<T>(initial);
  const [pendingDraftState, setPendingDraftState] = useState<T | null>(() => {
    const storage = getBrowserStorage();
    return storage ? readDraft(key, schema, storage) : null;
  });
  const [status, setStatus] = useState<DraftStatus>("idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const dirtyRef = useRef(false);
  const saverRef = useRef<DraftSaver | null>(null);

  if (saverRef.current === null) {
    const storage = getBrowserStorage();
    if (storage) {
      saverRef.current = createDraftSaver({
        key,
        storage,
        delayMs,
        onStatus: (next) => {
          setStatus(next);
          if (next === "saved") setSavedAt(new Date().toISOString());
        },
      });
    }
  }

  useEffect(() => {
    return () => {
      saverRef.current?.cancel();
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !dirtyRef.current) return;
    saverRef.current?.schedule(value);
  }, [value, hydrated]);

  const setValue = useCallback((updater: T | ((previous: T) => T)) => {
    dirtyRef.current = true;
    setValueState((previous) =>
      typeof updater === "function" ? (updater as (prev: T) => T)(previous) : updater,
    );
    setStatus((current) => (current === "unavailable" ? current : "pending"));
  }, []);

  const restoreDraft = useCallback(() => {
    if (pendingDraftState === null) return;
    dirtyRef.current = false;
    setValueState(pendingDraftState);
    setPendingDraftState(null);
    setStatus("saved");
    setSavedAt(new Date().toISOString());
  }, [pendingDraftState]);

  const discardDraft = useCallback(() => {
    const storage = getBrowserStorage();
    saverRef.current?.cancel();
    if (storage) removeDraft(key, storage);
    dirtyRef.current = false;
    setPendingDraftState(null);
    setStatus("idle");
    setSavedAt(null);
  }, [key]);

  const clearDraft = useCallback(() => {
    const storage = getBrowserStorage();
    saverRef.current?.cancel();
    if (storage) removeDraft(key, storage);
    dirtyRef.current = false;
    setPendingDraftState(null);
    setStatus("idle");
    setSavedAt(null);
  }, [key]);

  return {
    value,
    setValue,
    pendingDraft: hydrated ? pendingDraftState : null,
    status,
    savedAt,
    hydrated,
    restoreDraft,
    discardDraft,
    clearDraft,
  };
}
