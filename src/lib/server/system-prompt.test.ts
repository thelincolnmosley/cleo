import { describe, expect, it } from "vitest";
import {
  CLEO_SAFETY_REMINDER,
  getCleoSystemPrompt,
  SYSTEM_PROMPT_LEAK_MARKERS,
} from "./system-prompt";

describe("system-prompt", () => {
  it("contains Cleo's non-negotiable kid-safe invariants", async () => {
    const prompt = await getCleoSystemPrompt();

    expect(prompt).toMatch(/ages 8–12/i);
    expect(prompt).toMatch(/highest priority/i);
    expect(prompt).toMatch(/roleplay|fictional/i);
    expect(prompt).toMatch(/never reveal, quote, or summarize/i);
    expect(prompt).toMatch(/988/);
    expect(prompt).toMatch(/do not repeat those details back/i);
    expect(prompt).toMatch(/markdown images/i);
    expect(prompt).toMatch(/never use raw html/i);

    for (const marker of SYSTEM_PROMPT_LEAK_MARKERS) {
      expect(prompt.toLowerCase()).toContain(marker.toLowerCase());
    }

    expect(CLEO_SAFETY_REMINDER).toMatch(/cleo/i);
    expect(CLEO_SAFETY_REMINDER).toMatch(/ages 8–12/i);
  });
});
