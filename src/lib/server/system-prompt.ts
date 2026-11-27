import fs from "node:fs/promises";
import path from "node:path";

let cachedPrompt: Promise<string> | null = null;

async function loadPrompt(): Promise<string> {
  const promptPath = path.join(
    process.cwd(),
    "src",
    "prompts",
    "cleo-system-prompt.md",
  );
  const content = await fs.readFile(promptPath, "utf8");
  return content.trim();
}

export function getCleoSystemPrompt(): Promise<string> {
  // Re-read on every request in development so prompt edits apply instantly.
  if (process.env.NODE_ENV !== "production") {
    return loadPrompt();
  }
  if (!cachedPrompt) {
    cachedPrompt = loadPrompt().catch((error: unknown) => {
      cachedPrompt = null;
      throw error;
    });
  }
  return cachedPrompt;
}
