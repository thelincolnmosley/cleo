"use client";

import { useEffect } from "react";
import {
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  readStoredTheme,
  toggleTheme,
} from "@/lib/theme";
import { MoonIcon, SunIcon } from "./Icons";

export function ThemeToggle() {
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === THEME_STORAGE_KEY) {
        applyThemeToDocument(readStoredTheme());
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={() => {
        toggleTheme();
      }}
      className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-cleo-muted transition-colors hover:bg-cleo-active hover:text-cleo-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cleo-blue"
    >
      <span className="cleo-if-light inline-flex items-center justify-center">
        <MoonIcon className="h-4 w-4" />
        <span className="sr-only">Switch to dark theme</span>
      </span>
      <span className="cleo-if-dark inline-flex items-center justify-center">
        <SunIcon className="h-4 w-4" />
        <span className="sr-only">Switch to light theme</span>
      </span>
    </button>
  );
}
