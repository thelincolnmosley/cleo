export type CleoModelId = "gemma-4-31b";

export type CleoReasoningMode = "fast" | "thinking";

export interface CleoModelOption {
  id: CleoModelId;
  label: string;
  tagline: string;
  ollamaModel: string;
}

export interface CleoReasoningOption {
  id: CleoReasoningMode;
  label: string;
  tagline: string;
  ollamaThink: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  safetyRedirect?: boolean;
  thinking?: string;
  reasoningMode?: CleoReasoningMode;
}

export interface ChatThread {
  id: string;
  title: string;
  modelId: CleoModelId;
  reasoningMode: CleoReasoningMode;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface StarterPrompt {
  id: string;
  label: string;
}
