"use client";
import { useEffect } from "react";
import { setPresence } from "@/lib/services";

/**
 * Honest presence without a server: while the tab is visible we write a heartbeat
 * every 60s. Hidden tab / closed page => marked offline. Other users treat anyone
 * whose last heartbeat is older than 150s as offline, even if the "offline" write
 * never arrived (crash, lost network).
 */
export function usePresence(authUid: string | null, ready: boolean) {
  useEffect(() => {
    if (!authUid || !ready) return;
    const beat = () => {
      if (document.visibilityState === "visible") void setPresence(authUid, true);
    };
    const onVisibility = () => void setPresence(authUid, document.visibilityState === "visible");
    const onHide = () => void setPresence(authUid, false);

    beat();
    const timer = setInterval(beat, 60_000);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onHide);
    };
  }, [authUid, ready]);
}
