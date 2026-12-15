"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Fetches a server-signed start time when the form mounts (see src/lib/form-start.ts) and sends it with
 * the post. `refresh` gets a new one after a failed send, so "This form has expired" clears on retry.
 */
export function useFormStart() {
  const token = useRef("");
  const refresh = useCallback(() => {
    fetch("/api/contact/start", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { start?: unknown }) => {
        if (typeof j.start === "string") token.current = j.start;
      })
      .catch(() => undefined);
  }, []);
  useEffect(() => refresh(), [refresh]);
  return { start: () => token.current, refresh };
}
