import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { ThemeToggle } from "./ThemeToggle";

function mockMatchMedia(prefersDark: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-color-scheme: dark)" ? prefersDark : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function getColorSchemeMeta(): HTMLMetaElement | null {
  return document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
}

describe("ThemeToggle", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark">';
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("leaves meta as light dark with no stored override initially", () => {
    render(<ThemeToggle />);

    expect(getColorSchemeMeta()?.content).toBe("light dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it("toggles to dark when system is light, then back to system default", () => {
    mockMatchMedia(false);
    render(<ThemeToggle />);

    const button = screen.getByRole("button");
    fireEvent.click(button);

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(getColorSchemeMeta()?.content).toBe("dark");

    fireEvent.click(button);

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(getColorSchemeMeta()?.content).toBe("light dark");
  });

  it("toggles to light when system is dark, then back to system default", () => {
    mockMatchMedia(true);
    render(<ThemeToggle />);

    const button = screen.getByRole("button");
    fireEvent.click(button);

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(getColorSchemeMeta()?.content).toBe("light");

    fireEvent.click(button);

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(getColorSchemeMeta()?.content).toBe("light dark");
  });

  it("keeps a pinned override even if the system preference later matches it", () => {
    mockMatchMedia(false);
    render(<ThemeToggle />);

    const button = screen.getByRole("button");
    fireEvent.click(button);

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(getColorSchemeMeta()?.content).toBe("dark");

    // OS later switches to dark — stored pin must remain until toggled again
    mockMatchMedia(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(getColorSchemeMeta()?.content).toBe("dark");

    // Toggling now targets light, which differs from OS dark, so it stores "light"
    fireEvent.click(button);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(getColorSchemeMeta()?.content).toBe("light");
  });

  it("syncs meta color-scheme across tabs via storage events", () => {
    render(<ThemeToggle />);

    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: THEME_STORAGE_KEY,
        newValue: "dark",
      }),
    );
    expect(getColorSchemeMeta()?.content).toBe("dark");

    window.localStorage.removeItem(THEME_STORAGE_KEY);
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: THEME_STORAGE_KEY,
        newValue: null,
      }),
    );
    expect(getColorSchemeMeta()?.content).toBe("light dark");
  });

  it("applies the override to the document even if localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });

    mockMatchMedia(false);
    render(<ThemeToggle />);

    const button = screen.getByRole("button");
    fireEvent.click(button);
    expect(getColorSchemeMeta()?.content).toBe("dark");

    fireEvent.click(button);
    expect(getColorSchemeMeta()?.content).toBe("light dark");
  });
});
