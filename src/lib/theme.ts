export const THEME_STORAGE_KEY = "color-scheme";

export type ThemeOverride = "light" | "dark" | null;
export type ResolvedTheme = "light" | "dark";

function parseThemeOverride(value: string | null | undefined): ThemeOverride {
  return value === "light" || value === "dark" ? value : null;
}

export function getSystemTheme(): ResolvedTheme {
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function readDocumentThemeOverride(): ThemeOverride {
  if (typeof document === "undefined") return null;
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  return parseThemeOverride(meta?.content);
}

export function readStoredTheme(): ThemeOverride {
  if (typeof window !== "undefined") {
    try {
      return parseThemeOverride(window.localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return readDocumentThemeOverride();
    }
  }
  return readDocumentThemeOverride();
}

export function applyThemeToDocument(override: ThemeOverride): void {
  if (typeof document === "undefined") return;
  let meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (!meta && document.head) {
    meta = document.createElement("meta");
    meta.name = "color-scheme";
    document.head.appendChild(meta);
  }
  if (meta) {
    meta.content = override ?? "light dark";
  }
}

export function toggleTheme(): ThemeOverride {
  const system = getSystemTheme();
  const current = readStoredTheme() ?? system;
  const target: ResolvedTheme = current === "dark" ? "light" : "dark";
  const nextOverride: ThemeOverride = target === system ? null : target;

  if (typeof window !== "undefined") {
    try {
      if (nextOverride === null) {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextOverride);
      }
    } catch {
      // Still apply to the document even if storage is blocked
    }
  }

  applyThemeToDocument(nextOverride);
  return nextOverride;
}
