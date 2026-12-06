import { afterEach, describe, expect, it, vi } from "vitest";
import { detectMobileClient, isMobileUserAgent } from "./mobile-client";

const originalMatchMedia = window.matchMedia;
const originalMaxTouchPoints = window.navigator.maxTouchPoints;
const originalUserAgent = window.navigator.userAgent;

function mockMatchMedia(predicate: (query: string) => boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: predicate(query),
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

describe("mobile-client detection", () => {
  afterEach(() => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
    Object.defineProperty(window.navigator, "maxTouchPoints", {
      configurable: true,
      value: originalMaxTouchPoints,
    });
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value: originalUserAgent,
    });
    vi.restoreAllMocks();
  });

  it("detects mobile user agents and Client Hints", () => {
    expect(
      isMobileUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(true);
    expect(
      isMobileUserAgent(
        "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      ),
    ).toBe(true);
    expect(isMobileUserAgent("CustomApp/1.0", "?1")).toBe(true);
  });

  it("does not misclassify desktop browsers as mobile", () => {
    expect(
      isMobileUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "?0",
      ),
    ).toBe(false);
    expect(
      isMobileUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0",
      ),
    ).toBe(false);
  });

  it("detects mobile and touch state via viewport, pointer, and navigator", () => {
    mockMatchMedia(
      (query) =>
        query === "(max-width: 767px)" || query === "(pointer: coarse)",
    );

    expect(detectMobileClient()).toEqual({ isMobile: true, isTouch: true });
  });

  it("returns desktop non-touch defaults when desktop media and UA match", () => {
    mockMatchMedia(() => false);
    Object.defineProperty(window.navigator, "maxTouchPoints", {
      configurable: true,
      value: 0,
    });
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    });

    expect(detectMobileClient()).toEqual({ isMobile: false, isTouch: false });
  });
});
