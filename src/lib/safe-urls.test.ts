import { describe, expect, it } from "vitest";
import {
  containsMarkdownImage,
  isAllowedKidSafeUrl,
  KID_SAFE_LINK_DOMAINS,
} from "./safe-urls";

describe("safe-urls", () => {
  it("allows HTTPS URLs on curated kid-safe domains and subdomains", () => {
    expect(KID_SAFE_LINK_DOMAINS).toContain("nasa.gov");
    expect(isAllowedKidSafeUrl("https://www.nasa.gov")).toBe(true);
    expect(
      isAllowedKidSafeUrl("https://www.nasa.gov/learning-resources/"),
    ).toBe(true);
    expect(
      isAllowedKidSafeUrl("https://kids.nationalgeographic.com/animals"),
    ).toBe(true);
    expect(isAllowedKidSafeUrl("https://pbskids.org/games")).toBe(true);
    expect(isAllowedKidSafeUrl("https://scratch.mit.edu/projects")).toBe(true);
  });

  it("rejects non-HTTPS, non-allowlisted, userinfo, and lookalike domains", () => {
    expect(isAllowedKidSafeUrl("http://www.nasa.gov")).toBe(false);
    expect(isAllowedKidSafeUrl("javascript:alert(1)")).toBe(false);
    expect(
      isAllowedKidSafeUrl("data:text/html,<script>alert(1)</script>"),
    ).toBe(false);
    expect(isAllowedKidSafeUrl("https://example.com")).toBe(false);
    expect(isAllowedKidSafeUrl("https://nasa.gov.evil.example")).toBe(false);
    expect(isAllowedKidSafeUrl("https://user@www.nasa.gov")).toBe(false);
    expect(isAllowedKidSafeUrl("not a url")).toBe(false);
    expect(isAllowedKidSafeUrl("")).toBe(false);
    expect(isAllowedKidSafeUrl(undefined)).toBe(false);
  });

  it("detects Markdown image syntax", () => {
    expect(
      containsMarkdownImage("![Rocket](https://example.com/img.png)"),
    ).toBe(true);
    expect(containsMarkdownImage("![](data:image/png;base64,AAAA)")).toBe(true);
    expect(
      containsMarkdownImage("Look at [NASA](https://www.nasa.gov) instead!"),
    ).toBe(false);
  });
});
