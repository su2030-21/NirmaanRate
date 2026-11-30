"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { logout, me, SIGNED_OUT } from "./api";
import type { SessionUser } from "./types";

type Ctx = { user: SessionUser | null; ready: boolean; refresh: () => Promise<void>; signOut: () => Promise<void> };
const SessionCtx = createContext<Ctx>({ user: null, ready: false, refresh: async () => {}, signOut: async () => {} });

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    setUser(await me());
    setReady(true);
  }, []);

  useEffect(() => {
    me().then((u) => { setUser(u); setReady(true); });
    const onSignedOut = () => setUser(null);
    window.addEventListener(SIGNED_OUT, onSignedOut);
    return () => window.removeEventListener(SIGNED_OUT, onSignedOut);
  }, [refresh]);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
  }, []);

  return <SessionCtx.Provider value={{ user, ready, refresh, signOut }}>{children}</SessionCtx.Provider>;
}

export const useSession = () => useContext(SessionCtx);
