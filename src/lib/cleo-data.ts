import type {
  ChatThread,
  CleoModelOption,
  CleoReasoningMode,
  CleoReasoningOption,
  StarterPrompt,
} from "./cleo-types";

export const USER_PROFILE = {
  name: "Grant",
  age: 10,
  initial: "G",
  safetyLabel: "Kid-Safe Active",
} as const;

export const CLEO_MODELS: readonly CleoModelOption[] = [
  {
    id: "gemma-4-31b",
    label: "Gemma 4 31B",
    tagline: "Thoughtful helper for big questions",
    ollamaModel: "gemma4:31b",
  },
] as const;

export const DEFAULT_REASONING_MODE: CleoReasoningMode = "thinking";

export const CLEO_REASONING_MODES: readonly CleoReasoningOption[] = [
  {
    id: "fast",
    label: "Fast",
    tagline: "Quick, direct answers",
    ollamaThink: false,
  },
  {
    id: "thinking",
    label: "Thinking",
    tagline: "Thinks before answering",
    ollamaThink: true,
  },
] as const;

const VALID_REASONING_MODES = new Set<string>(
  CLEO_REASONING_MODES.map((mode) => mode.id),
);

export function isCleoReasoningMode(
  value: unknown,
): value is CleoReasoningMode {
  return typeof value === "string" && VALID_REASONING_MODES.has(value);
}

export function getReasoningModeOption(
  mode: CleoReasoningMode,
): CleoReasoningOption {
  return (
    CLEO_REASONING_MODES.find((option) => option.id === mode) ??
    CLEO_REASONING_MODES[1]
  );
}

export const STARTER_PROMPTS: readonly StarterPrompt[] = [
  { id: "tiny-cloud", label: "Story about a tiny cloud" },
  { id: "friendly-monster", label: "Invent a friendly monster" },
  { id: "silly-joke", label: "Tell a silly joke" },
  { id: "dogs-wag-tails", label: "Why do dogs wag tails?" },
] as const;

export const QUICK_IDEAS: readonly string[] = [
  "Give me a fun riddle to solve",
  "Tell me a cool space fact",
  "Help me invent a superhero gadget",
  "Explain how rainbows work",
] as const;

export const INITIAL_THREADS: readonly ChatThread[] = [
  {
    id: "thread-cloud-rain",
    title: "A cloud who lost its rain",
    modelId: "gemma-4-31b",
    reasoningMode: DEFAULT_REASONING_MODE,
    updatedAt: "2026-11-27T01:30:00.000Z",
    messages: [
      {
        id: "msg-cloud-1",
        role: "user",
        content: "Tell me a story about a cloud who lost its rain.",
        createdAt: "2026-11-27T01:30:00.000Z",
      },
      {
        id: "msg-cloud-2",
        role: "assistant",
        content:
          "High above Maple Hill floated Pip, the tiniest puff of a cloud in the sky. One sunny Tuesday, Pip tried to make a drizzle for a thirsty sunflower—and only a single squeaky bubble popped out!\n\nSo Pip drifted down past a waterfall, gathered shiny mist droplets like silver marbles, and giggled so hard that a gentle, sparkly shower rained right onto the garden. The sunflower stretched tall and waved a bright yellow petal.\n\nWant to decide where Pip floats next—a desert cactus or a sleepy frog pond?",
        createdAt: "2026-11-27T01:30:04.000Z",
      },
    ],
  },
  {
    id: "thread-cats-purr",
    title: "Why do cats purr?",
    modelId: "gemma-4-31b",
    reasoningMode: DEFAULT_REASONING_MODE,
    updatedAt: "2026-11-26T22:15:00.000Z",
    messages: [
      {
        id: "msg-cats-1",
        role: "user",
        content: "Why do cats purr?",
        createdAt: "2026-11-26T22:15:00.000Z",
      },
      {
        id: "msg-cats-2",
        role: "assistant",
        content:
          'Cats purr by vibrating the muscles in their voice box as they breathe in and out—almost like a tiny, cozy motor!\n\nMost of the time, a purr means "I feel safe and happy," like when a cat curls up in a warm sunbeam. Cool bonus fact: cats also purr when they want to calm themselves down or heal faster, because those gentle vibrations are soothing for their bones and muscles.\n\nDo you have a pet cat, or a favorite animal you want to explore next?',
        createdAt: "2026-11-26T22:15:03.000Z",
      },
    ],
  },
];
