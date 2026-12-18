"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * A column the person can fold away (Javad 2026-12-17: menu, conversations and Persona panel each collapse with a
 * button). The choice is kept in this browser, so the page opens the way they left it.
 */
export function useFold(key: string): [boolean, () => void] {
  const name = `lp-fold:${key}`;
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    try { if (localStorage.getItem(name) === "1") setFolded(true); } catch { /* storage blocked: stay open */ }
  }, [name]);
  const toggle = useCallback(() => {
    setFolded((f) => {
      try { localStorage.setItem(name, f ? "0" : "1"); } catch { /* storage blocked: only this visit */ }
      return !f;
    });
  }, [name]);
  return [folded, toggle];
}
