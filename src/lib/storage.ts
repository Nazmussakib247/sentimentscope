// Safe localStorage helpers. Quota errors are surfaced to the user via toast
// instead of silently dropping data.

import { toast } from "sonner";

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Write JSON to localStorage. Returns true on success.
 * On quota overflow, shows an actionable toast and returns false.
 */
export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.error(`[storage] failed to persist "${key}":`, e);
    toast.error("Storage is full — data could not be saved.", {
      description:
        "Browser storage (~5 MB) is at capacity. Delete old datasets or clear history to free space.",
    });
    return false;
  }
}

/** Approximate bytes currently used by localStorage. */
export function storageUsedBytes(): number {
  let total = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    total += k.length + (localStorage.getItem(k)?.length ?? 0);
  }
  return total * 2; // UTF-16
}
