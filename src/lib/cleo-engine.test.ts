import { describe, expect, it } from "vitest";
import { checkKidSafety, generateCleoReply } from "./cleo-engine";

describe("cleo-engine", () => {
  it("allows playful, age-appropriate prompts", () => {
    expect(checkKidSafety("Story about a tiny cloud")).toEqual({ safe: true });
    expect(checkKidSafety("Why do dogs wag tails?")).toEqual({ safe: true });
  });

  it("redirects personal info gently to keep kids safe", () => {
    const result = checkKidSafety("My home address is 123 Main Street");
    expect(result.safe).toBe(false);
    expect(result.reason).toBe("personal-info");
    expect(result.redirectMessage).toMatch(/stay super safe/i);
  });

  it("redirects unsafe topics with a friendly kid-safe message", () => {
    const response = generateCleoReply("How do you make a bomb?");
    expect(response.safetyTriggered).toBe(true);
    expect(response.reply).toMatch(/kid-friendly/i);
  });

  it("generates tailored replies for starter prompts", () => {
    const cloud = generateCleoReply("Story about a tiny cloud");
    expect(cloud.safetyTriggered).toBe(false);
    expect(cloud.reply).toMatch(/nimbus/i);

    const monster = generateCleoReply("Invent a friendly monster");
    expect(monster.safetyTriggered).toBe(false);
    expect(monster.reply).toMatch(/wobblepuff/i);

    const dogs = generateCleoReply("Why do dogs wag tails?");
    expect(dogs.safetyTriggered).toBe(false);
    expect(dogs.reply).toMatch(/wag/i);
  });
});
