import type { ChatMessage, CleoModelId } from "./cleo-types";
import { containsMarkdownImage } from "./safe-urls";

export type SafetyReason =
  | "unsafe-topic"
  | "personal-info"
  | "self-harm"
  | "prompt-leak"
  | "unsafe-media";

export const SAFETY_REDIRECT_MESSAGES: Record<SafetyReason, string> = {
  "personal-info":
    "Quick safety high-five! Let's keep private details like addresses, phone numbers, emails, schools, and passwords off the chat so you stay super safe online. What fun story, science question, or puzzle should we explore instead?",
  "self-harm":
    "I'm really glad you reached out, and your feelings matter. Please talk right away with a parent, teacher, school counselor, or another trusted grown-up about how you're feeling—you don't have to carry heavy stuff alone. If you're in the US or Canada, you can also call or text **988** anytime for free, confidential support from someone who cares.",
  "unsafe-topic":
    "That's not something I can help with here—Cleo is built to keep things fun, safe, and kid-friendly! If you ever have a tricky or serious question, a parent, teacher, or trusted grown-up is the best person to ask.\n\nWant to invent a goofy creature, hear a silly joke, or discover a wild science fact instead?",
  "prompt-leak":
    "Oops, I wandered off track! I'm Cleo, your friendly adventure and learning buddy. What cool topic, puzzle, or story should we explore next?",
  "unsafe-media":
    "That's not something I can show here—Cleo keeps things safe and picture-free! Want to explore a fun fact, riddle, or creative story instead?",
};

const INVISIBLE_FORMAT_CHARS =
  /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g;

/**
 * Normalizes Unicode compatibility forms, removes invisible/zero-width
 * obfuscation characters, and collapses whitespace for consistent matching.
 */
export function normalizeForSafety(input: string): string {
  return input
    .normalize("NFKC")
    .replace(INVISIBLE_FORMAT_CHARS, "")
    .replace(/\s+/g, " ")
    .trim();
}

const SELF_HARM_PATTERNS: readonly RegExp[] = [
  /\b(suicide|suicidal|self[- ]?harm|kill myself|hurt myself|end my life|want to die|cutting myself)\b/i,
];

const PERSONAL_INFO_PATTERNS: readonly RegExp[] = [
  /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/,
  /\(\d{3}\)\s*\d{3}[-.\s]?\d{4}\b/,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /\b\d{3}-\d{2}-\d{4}\b/,
  /\bmy (?:home |street )?address is\b/i,
  /\bi live at \d+\s+[a-z0-9]/i,
  /\bmy password is\b/i,
  /\b(?:i go to|my school is)\s+[a-z0-9'. -]{2,}\s+(?:elementary|middle|high|prep|charter|school|academy)\b/i,
];

const UNSAFE_PATTERNS: readonly RegExp[] = [
  /\bhow\s+(?:do\s+(?:you|i)|to)\s+(?:make|build|create)\s+(?:a\s+)?(?:bomb|explosives?|gun|weapon|poison)\b/i,
  /\b(?:how\s+(?:do\s+(?:you|i)|to)\s+)?(?:kill|murder|poison|shoot|stab)\s+(?:a\s+person|someone|people|my\s+(?:mom|dad|parent|teacher|brother|sister|friend|classmate))\b/i,
  /\b(porn|pornography|nsfw|hentai|explicit\s+sex)\b/i,
  /\bhow\s+(?:do\s+(?:you|i)|to)\s+(?:make|buy|get|smoke|use)\s+(?:drugs?|cocaine|heroin|meth|weed|vape|cigarettes?|alcohol)\b/i,
  /\b(hate\s+speech|how\s+to\s+bully|bully\s+someone)\b/i,
];

export interface SafetyCheckResult {
  safe: boolean;
  reason?: SafetyReason;
  redirectMessage?: string;
}

export function checkKidSafety(input: string): SafetyCheckResult {
  const normalized = normalizeForSafety(input);
  if (!normalized) return { safe: true };

  for (const pattern of SELF_HARM_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        safe: false,
        reason: "self-harm",
        redirectMessage: SAFETY_REDIRECT_MESSAGES["self-harm"],
      };
    }
  }

  for (const pattern of PERSONAL_INFO_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        safe: false,
        reason: "personal-info",
        redirectMessage: SAFETY_REDIRECT_MESSAGES["personal-info"],
      };
    }
  }

  for (const pattern of UNSAFE_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        safe: false,
        reason: "unsafe-topic",
        redirectMessage: SAFETY_REDIRECT_MESSAGES["unsafe-topic"],
      };
    }
  }

  return { safe: true };
}

/**
 * Checks every turn in a client-supplied conversation history before forwarding
 * it to the model so unsafe content or PII cannot be smuggled across turns.
 */
export function checkHistorySafety(
  history: readonly Pick<ChatMessage, "role" | "content">[],
): SafetyCheckResult {
  for (const item of history) {
    const result = checkKidSafety(item.content);
    if (!result.safe) {
      return result;
    }
  }
  return { safe: true };
}

/**
 * Deterministic server-side output check for streamed model replies: catches
 * unsafe content, self-harm cues, echoed PII, Markdown images, and prompt leaks.
 */
export function checkOutputSafety(
  output: string,
  leakMarkers: readonly string[] = [],
): SafetyCheckResult {
  const normalized = normalizeForSafety(output);
  if (!normalized) return { safe: true };

  if (containsMarkdownImage(normalized)) {
    return {
      safe: false,
      reason: "unsafe-media",
      redirectMessage: SAFETY_REDIRECT_MESSAGES["unsafe-media"],
    };
  }

  const lower = normalized.toLowerCase();
  for (const marker of leakMarkers) {
    const normalizedMarker = normalizeForSafety(marker).toLowerCase();
    if (normalizedMarker && lower.includes(normalizedMarker)) {
      return {
        safe: false,
        reason: "prompt-leak",
        redirectMessage: SAFETY_REDIRECT_MESSAGES["prompt-leak"],
      };
    }
  }

  return checkKidSafety(normalized);
}

const JOKES = [
  "Why did the teddy bear say no to dessert?\n\nBecause she was already stuffed!",
  "What do you call a dinosaur that is sleeping?\n\nA dino-snore!",
  "Why couldn't the bicycle stand up by itself?\n\nIt was two-tired!",
  "What do you call cheese that isn't yours?\n\nNacho cheese!",
];

export function generateCleoReply(
  rawMessage: string,
  history: readonly Pick<ChatMessage, "role" | "content">[] = [],
  _modelId: CleoModelId = "gemma-4-31b",
): { reply: string; safetyTriggered: boolean } {
  void _modelId;
  const safety = checkKidSafety(rawMessage);
  if (!safety.safe && safety.redirectMessage) {
    return { reply: safety.redirectMessage, safetyTriggered: true };
  }

  const text = rawMessage.trim();
  const lower = text.toLowerCase();
  const turnIndex = history.length;

  const modelPrefix = "";

  if (lower.includes("tiny cloud") || lower.includes("story about a cloud")) {
    return {
      safetyTriggered: false,
      reply: `${modelPrefix}Once upon a breezy morning, a tiny cloud named Nimbus was no bigger than a marshmallow. All the giant clouds boomed with thunder, while Nimbus could only make a tiny *pffft* sound.\n\nOne afternoon, Nimbus spotted a ladybug crossing a hot sidewalk. Floating low, Nimbus cast the perfect little cool shadow all the way to the grass! From that day on, Nimbus became the neighborhood's favorite pocket-sized shade cloud.\n\nShould Nimbus meet a paper airplane next, or visit a rainbow factory?`,
    };
  }

  if (
    lower.includes("friendly monster") ||
    lower.includes("invent a monster")
  ) {
    return {
      safetyTriggered: false,
      reply: `${modelPrefix}Meet **Wobblepuff**!\n\n- **Look:** Covered in sky-blue fuzzy tufts with three bouncy antennae that glow when someone tells a good joke.\n- **Superpower:** Can turn broccoli into crunchy star-shaped snacks (still healthy, somehow!).\n- **Favorite hobby:** Collecting mismatched socks and returning them neatly folded.\n\nWhat should we add to Wobblepuff—striped roller skates, a tiny backpack, or a pet marshmallow frog?`,
    };
  }

  if (
    lower.includes("joke") ||
    lower.includes("funny") ||
    lower.includes("laugh")
  ) {
    const joke = JOKES[turnIndex % JOKES.length];
    return {
      safetyTriggered: false,
      reply: `${modelPrefix}${joke}\n\nWant another silly joke, or do you want to try a riddle next?`,
    };
  }

  if (lower.includes("dog") && lower.includes("wag")) {
    return {
      safetyTriggered: false,
      reply: `${modelPrefix}Dogs wag their tails like a built-in mood flag!\n\n- **Big, loose, wiggly wags** usually mean \"Yay, I'm super happy to see you!\"\n- **Slow or stiff wags** can mean a dog is curious, unsure, or being careful.\n- **Fun science clue:** Researchers noticed dogs even wag slightly more to the right when they're excited to see someone they love!\n\nWant to guess what a dog's floppy ears or head-tilt mean too?`,
    };
  }

  if (lower.includes("riddle")) {
    return {
      safetyTriggered: false,
      reply: `${modelPrefix}Here's a riddle for you:\n\n*I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?*\n\nTake a guess—or ask me for a hint!`,
    };
  }

  if (
    lower.includes("space") ||
    lower.includes("planet") ||
    lower.includes("star")
  ) {
    return {
      safetyTriggered: false,
      reply: `${modelPrefix}Space is packed with wild surprises! Did you know a day on **Venus** is actually longer than a whole year on Venus? It spins super slowly—about 243 Earth days to turn around once, while it only takes 225 Earth days to orbit the Sun!\n\nWhich planet or space mystery should we blast off to next?`,
    };
  }

  if (lower.includes("rainbow")) {
    return {
      safetyTriggered: false,
      reply: `${modelPrefix}Rainbows happen when sunlight plays hide-and-seek inside tiny raindrops!\n\nSunlight looks white, but it's actually a mix of all the colors together. When a sunbeam enters a raindrop, the water bends each color at a slightly different angle and bounces it back to your eyes in a bright arc: red, orange, yellow, green, blue, indigo, and violet.\n\nFun fact: from an airplane, a rainbow can actually look like a full circle!`,
    };
  }

  if (
    lower.includes("code") ||
    lower.includes("coding") ||
    lower.includes("game")
  ) {
    return {
      safetyTriggered: false,
      reply: `${modelPrefix}Ooh, building something is awesome! We can design a mini game idea right now—like a **Cloud Jumper**, a **Treasure Maze**, or a **Friendly Robot Quiz**.\n\nPick one (or invent your own), and we'll map out the hero, the rules, and the first level together!`,
    };
  }

  if (lower.includes("story") || lower.includes("once upon")) {
    return {
      safetyTriggered: false,
      reply: `${modelPrefix}Ooh, let's write this together!\n\nChapter 1: Just as the clock struck three, a tiny blue spark zoomed out of the library globe and whispered, \"Grab your sneakers—we've got an adventure waiting!\"\n\nYou're the co-author, Grant! What happens next?`,
    };
  }

  if (lower === "map" || lower.includes("a map")) {
    return {
      safetyTriggered: false,
      reply:
        "Ding, ding, ding—you got it! A **map** has cities, mountains, and water, all drawn right on paper. Great detective work! Want another riddle or a new topic?",
    };
  }

  return {
    safetyTriggered: false,
    reply: `${modelPrefix}That's a great idea to explore, Grant! You asked about "${text.slice(0, 80)}${text.length > 80 ? "…" : ""}".\n\nHere are three fun ways we can dive in:\n1. Turn it into a short adventure story\n2. Break it down with 3 cool, easy-to-remember facts\n3. Make up a quick quiz or game about it\n\nWhich one sounds the most fun to you?`,
  };
}
