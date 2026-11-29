"use client";

import { MotionConfig, useReducedMotion } from "framer-motion";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface MotionState {
  reduced: boolean;
  setUserPreference: (reduce: boolean) => void;
}

const MotionContext = createContext<MotionState>({ reduced: false, setUserPreference: () => {} });

export const useMotionPreference = () => useContext(MotionContext);

export function MotionProvider({ children }: { children: ReactNode }) {
  const system = useReducedMotion();
  const [user, setUser] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(user);
  }, [user]);

  return (
    <MotionContext.Provider value={{ reduced: user || Boolean(system), setUserPreference: setUser }}>
      <MotionConfig reducedMotion={user ? "always" : "user"} transition={{ ease: [0.22, 1, 0.36, 1] }}>
        {children}
      </MotionConfig>
    </MotionContext.Provider>
  );
}

/** Terapkan preferensi gerak yang tersimpan di akun. */
export function ApplyMotionPreference({ reduce }: { reduce: boolean }) {
  const { setUserPreference } = useMotionPreference();
  useEffect(() => setUserPreference(reduce), [reduce, setUserPreference]);
  return null;
}
