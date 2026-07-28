import { useCallback, useEffect, useState } from "react";
import { hashPassword, verifyPassword, type PasswordRecord } from "@/lib/password";
import { readJson, writeJson } from "@/lib/storage";

export type User = {
  id: string;
  name: string;
  email: string;
  bio: string;
  avatar: string; // data URL or empty
  createdAt: string;
};

type StoredAccount = User & {
  password?: string; // legacy plaintext field — migrated away on first read
  credentials?: PasswordRecord;
};

const USERS_KEY = "sentimentscope:users";
const SESSION_KEY = "sentimentscope:session";

function readUsers(): StoredAccount[] {
  return readJson<StoredAccount[]>(USERS_KEY, []);
}

function writeUsers(users: StoredAccount[]): boolean {
  return writeJson(USERS_KEY, users);
}

function readSession(): User | null {
  return readJson<User | null>(SESSION_KEY, null);
}

function publicUser(a: StoredAccount): User {
  const { password: _pw, credentials: _cred, ...rest } = a;
  return rest;
}

/**
 * One-time migration: any account still carrying a legacy plaintext password
 * gets it hashed and the plaintext removed.
 */
async function migrateLegacyAccounts(): Promise<void> {
  const users = readUsers();
  if (!users.some((u) => typeof u.password === "string")) return;
  const migrated = await Promise.all(
    users.map(async (u) => {
      if (typeof u.password !== "string") return u;
      const credentials = await hashPassword(u.password);
      const { password: _pw, ...rest } = u;
      return { ...rest, credentials };
    }),
  );
  writeUsers(migrated);
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(() => readSession());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void migrateLegacyAccounts();
    const onStorage = (e: StorageEvent) => {
      if (e.key === SESSION_KEY) setUser(readSession());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    setLoading(true);
    try {
      await migrateLegacyAccounts();
      const users = readUsers();
      const found = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!found || !found.credentials) throw new Error("No account found with that email.");
      const ok = await verifyPassword(password, found.credentials);
      if (!ok) throw new Error("Incorrect password.");
      const pub = publicUser(found);
      writeJson(SESSION_KEY, pub);
      setUser(pub);
      return pub;
    } finally {
      setLoading(false);
    }
  }, []);

  const signup = useCallback(
    async (name: string, email: string, password: string): Promise<User> => {
      setLoading(true);
      try {
        const users = readUsers();
        if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
          throw new Error("An account with this email already exists.");
        }
        const credentials = await hashPassword(password);
        const account: StoredAccount = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          credentials,
          bio: "",
          avatar: "",
          createdAt: new Date().toISOString(),
        };
        if (!writeUsers([...users, account])) {
          throw new Error("Could not save the account — browser storage is full.");
        }
        const pub = publicUser(account);
        writeJson(SESSION_KEY, pub);
        setUser(pub);
        return pub;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<Pick<User, "name" | "email" | "bio" | "avatar">>) => {
      const current = readSession();
      if (!current) throw new Error("Not signed in.");
      const users = readUsers();
      const idx = users.findIndex((u) => u.id === current.id);
      if (idx < 0) throw new Error("Account not found.");
      // unique email check
      if (patch.email && patch.email.toLowerCase() !== current.email.toLowerCase()) {
        if (users.some((u) => u.email.toLowerCase() === patch.email!.toLowerCase())) {
          throw new Error("Another account already uses this email.");
        }
      }
      const updated: StoredAccount = {
        ...users[idx],
        ...patch,
        email: (patch.email ?? users[idx].email).toLowerCase(),
      };
      users[idx] = updated;
      if (!writeUsers(users)) throw new Error("Could not save — browser storage is full.");
      const pub = publicUser(updated);
      writeJson(SESSION_KEY, pub);
      setUser(pub);
      return pub;
    },
    [],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const current = readSession();
      if (!current) throw new Error("Not signed in.");
      await migrateLegacyAccounts();
      const users = readUsers();
      const idx = users.findIndex((u) => u.id === current.id);
      if (idx < 0) throw new Error("Account not found.");
      const cred = users[idx].credentials;
      if (!cred || !(await verifyPassword(currentPassword, cred))) {
        throw new Error("Current password is incorrect.");
      }
      users[idx] = { ...users[idx], credentials: await hashPassword(newPassword) };
      if (!writeUsers(users)) throw new Error("Could not save — browser storage is full.");
    },
    [],
  );

  return { user, loading, login, signup, logout, updateProfile, changePassword };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
