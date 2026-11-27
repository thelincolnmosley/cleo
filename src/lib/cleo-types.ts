export type CleoModelId = "gemma-4-31b";

export interface CleoModelOption {
  id: CleoModelId;
  label: string;
  tagline: string;
  ollamaModel: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  safetyRedirect?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  modelId: CleoModelId;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface StarterPrompt {
  id: string;
  label: string;
}
