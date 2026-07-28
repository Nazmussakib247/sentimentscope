import { useCallback, useEffect, useState } from "react";

export type NotificationType = "info" | "success" | "warning" | "error";

export type AppNotification = {
  id: string;
  title: string;
  description?: string;
  type: NotificationType;
  timestamp: number;
  read: boolean;
  href?: string;
};

const KEY = "sentimentscope:notifications";
const MAX = 50;

function read(): AppNotification[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AppNotification[]) : [];
  } catch {
    return [];
  }
}

function write(items: AppNotification[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // ignore quota
  }
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>(() => read());

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setNotifications(read());
    };
    const onCustom = () => setNotifications(read());
    window.addEventListener("storage", onStorage);
    window.addEventListener("notifications:changed", onCustom);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("notifications:changed", onCustom);
    };
  }, []);

  const persist = (next: AppNotification[]) => {
    setNotifications(next);
    write(next);
    window.dispatchEvent(new Event("notifications:changed"));
  };

  const add = useCallback(
    (n: Omit<AppNotification, "id" | "timestamp" | "read"> & { read?: boolean }) => {
      const item: AppNotification = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: Date.now(),
        read: n.read ?? false,
        title: n.title,
        description: n.description,
        type: n.type,
        href: n.href,
      };
      const current = read();
      const next = [item, ...current].slice(0, MAX);
      persist(next);
      return item;
    },
    [],
  );

  const markAllRead = useCallback(() => {
    const current = read();
    persist(current.map((n) => ({ ...n, read: true })));
  }, []);

  const markRead = useCallback((id: string) => {
    const current = read();
    persist(current.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const remove = useCallback((id: string) => {
    const current = read();
    persist(current.filter((n) => n.id !== id));
  }, []);

  const clear = useCallback(() => {
    persist([]);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return { notifications, unreadCount, add, markRead, markAllRead, remove, clear };
}

/**
 * Fire-and-forget notification dispatch from anywhere (no React needed).
 */
export function pushNotification(
  n: Omit<AppNotification, "id" | "timestamp" | "read"> & { read?: boolean },
) {
  const item: AppNotification = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
    read: n.read ?? false,
    title: n.title,
    description: n.description,
    type: n.type,
    href: n.href,
  };
  const current = read();
  const next = [item, ...current].slice(0, MAX);
  write(next);
  window.dispatchEvent(new Event("notifications:changed"));
  return item;
}
