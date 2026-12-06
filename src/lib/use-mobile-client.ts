"use client";

import { useEffect, useState } from "react";
import {
  MOBILE_MEDIA_QUERY,
  type MobileClientInfo,
  detectMobileClient,
} from "./mobile-client";

const INITIAL_CLIENT_INFO: MobileClientInfo = {
  isMobile: false,
  isTouch: false,
};

function syncDocumentClientAttributes(info: MobileClientInfo) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.client = info.isMobile
    ? "mobile"
    : "desktop";
  document.documentElement.dataset.touch = info.isTouch ? "true" : "false";
}

export function useMobileClient(): MobileClientInfo {
  const [clientInfo, setClientInfo] =
    useState<MobileClientInfo>(INITIAL_CLIENT_INFO);

  useEffect(() => {
    let cancelled = false;

    const update = () => {
      if (cancelled) return;
      const next = detectMobileClient();
      syncDocumentClientAttributes(next);
      setClientInfo((prev) =>
        prev.isMobile === next.isMobile && prev.isTouch === next.isTouch
          ? prev
          : next,
      );
    };

    // Defer initial sync via microtask to match SSR hydration cleanly.
    void Promise.resolve().then(update);

    if (typeof window.matchMedia !== "function") {
      return () => {
        cancelled = true;
      };
    }

    const viewportMql = window.matchMedia(MOBILE_MEDIA_QUERY);
    const pointerMql = window.matchMedia("(pointer: coarse)");

    viewportMql.addEventListener("change", update);
    pointerMql.addEventListener("change", update);

    return () => {
      cancelled = true;
      viewportMql.removeEventListener("change", update);
      pointerMql.removeEventListener("change", update);
    };
  }, []);

  return clientInfo;
}
