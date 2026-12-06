"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  DEFAULT_REASONING_MODE,
  INITIAL_THREADS,
  isCleoReasoningMode,
  QUICK_IDEAS,
  STARTER_PROMPTS,
  USER_PROFILE,
} from "@/lib/cleo-data";
import type {
  ChatMessage,
  ChatThread,
  CleoModelId,
  CleoReasoningMode,
} from "@/lib/cleo-types";
import { CleoMascot } from "./CleoMascot";
import { DeleteChatDialog } from "./DeleteChatDialog";
import {
  FourPointStarIcon,
  LockIcon,
  MicIcon,
  PlusIcon,
  SendArrowIcon,
  ShieldCheckIcon,
  SidebarIcon,
  TrashIcon,
} from "./Icons";
import { MarkdownMessage } from "./MarkdownMessage";
import { ModelSelector } from "./ModelSelector";
import { ReasoningSelector } from "./ReasoningSelector";
import { ThemeToggle } from "./ThemeToggle";
import { useMobileClient } from "@/lib/use-mobile-client";

const STORAGE_KEY = "cleo-prototype-threads-v1";
const MAX_MESSAGE_CHARS = 1000;

let idCounter = 0;
// Include a timestamp so IDs stay unique across reloads (persisted threads
// would otherwise collide with a counter that restarts at 0).
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function createInitialDraftThread(
  modelId: CleoModelId,
  reasoningMode: CleoReasoningMode,
): ChatThread {
  return {
    id: "draft-initial",
    title: "New chat",
    modelId,
    reasoningMode,
    messages: [],
    updatedAt: "2026-11-27T02:00:00.000Z",
  };
}

function createDraftThread(
  modelId: CleoModelId,
  reasoningMode: CleoReasoningMode,
): ChatThread {
  return {
    id: nextId("draft"),
    title: "New chat",
    modelId,
    reasoningMode,
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

function summarizeTitle(message: string): string {
  const cleaned = message.trim().replace(/\s+/g, " ");
  if (cleaned.length <= 36) return cleaned;
  return `${cleaned.slice(0, 35).trimEnd()}…`;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function CleoChatApp() {
  const [modelId, setModelId] = useState<CleoModelId>("gemma-4-31b");
  const [reasoningMode, setReasoningMode] = useState<CleoReasoningMode>(
    DEFAULT_REASONING_MODE,
  );
  const [threads, setThreads] = useState<ChatThread[]>(() => [
    createInitialDraftThread("gemma-4-31b", DEFAULT_REASONING_MODE),
    ...INITIAL_THREADS,
  ]);
  const [activeThreadId, setActiveThreadId] = useState<string>("draft-initial");
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    needsSettings?: boolean;
  } | null>(null);
  const [showQuickIdeas, setShowQuickIdeas] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [pendingDeleteThread, setPendingDeleteThread] =
    useState<ChatThread | null>(null);
  const { isMobile, isTouch } = useMobileClient();

  const threadListId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const drawerTouchStartXRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const activeRequestRef = useRef<{
    threadId: string;
    controller: AbortController;
  } | null>(null);
  const hasHydratedRef = useRef(false);
  const hasUserActedRef = useRef(false);

  // Hydrate saved threads from localStorage after mount (SSR-safe)
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      hasHydratedRef.current = true;
      if (hasUserActedRef.current) return;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (!saved) return;
        const parsed = JSON.parse(saved) as ChatThread[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map((thread) => ({
            ...thread,
            modelId: "gemma-4-31b" as CleoModelId,
            reasoningMode: isCleoReasoningMode(thread.reasoningMode)
              ? thread.reasoningMode
              : DEFAULT_REASONING_MODE,
          }));
          setThreads(normalized);
          setActiveThreadId(normalized[0].id);
          setModelId("gemma-4-31b");
          setReasoningMode(normalized[0].reasoningMode);
        }
      } catch {
        // Ignore storage read errors in restricted environments
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist threads on change
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(threads));
    } catch {
      // Ignore storage write errors
    }
  }, [threads]);

  // Stop any active voice capture or in-flight request when leaving the page
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      activeRequestRef.current?.controller.abort();
    };
  }, []);

  // Dismiss mobile sidebar drawer with Escape
  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileSidebarOpen]);

  const activeThread =
    threads.find((thread) => thread.id === activeThreadId) ?? threads[0];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length, isThinking]);

  const handleModelChange = (nextModel: CleoModelId) => {
    hasUserActedRef.current = true;
    hasHydratedRef.current = true;
    setModelId(nextModel);
    setThreads((prev) =>
      prev.map((thread) =>
        thread.id === activeThread.id
          ? { ...thread, modelId: nextModel }
          : thread,
      ),
    );
  };

  const handleReasoningModeChange = (nextMode: CleoReasoningMode) => {
    hasUserActedRef.current = true;
    hasHydratedRef.current = true;
    setReasoningMode(nextMode);
    setThreads((prev) =>
      prev.map((thread) =>
        thread.id === activeThread.id
          ? { ...thread, reasoningMode: nextMode }
          : thread,
      ),
    );
  };

  const handleNewChat = () => {
    hasUserActedRef.current = true;
    hasHydratedRef.current = true;
    setErrorBanner(null);
    setShowQuickIdeas(false);
    setMobileSidebarOpen(false);

    // Reuse an existing empty draft at the top if present
    const existingEmpty = threads.find((t) => t.messages.length === 0);
    if (existingEmpty) {
      if (existingEmpty.reasoningMode !== reasoningMode) {
        setThreads((prev) =>
          prev.map((thread) =>
            thread.id === existingEmpty.id
              ? { ...thread, reasoningMode }
              : thread,
          ),
        );
      }
      setActiveThreadId(existingEmpty.id);
      if (!isMobile && !isTouch) {
        textareaRef.current?.focus();
      }
      return;
    }

    const nextDraft = createDraftThread(modelId, reasoningMode);
    setThreads((prev) => [nextDraft, ...prev]);
    setActiveThreadId(nextDraft.id);
    setDraft("");
    if (!isMobile && !isTouch) {
      textareaRef.current?.focus();
    }
  };

  const handleSelectThread = (threadId: string) => {
    const target = threads.find((t) => t.id === threadId);
    if (!target) return;
    setActiveThreadId(target.id);
    setModelId(target.modelId);
    setReasoningMode(
      isCleoReasoningMode(target.reasoningMode)
        ? target.reasoningMode
        : DEFAULT_REASONING_MODE,
    );
    setErrorBanner(null);
    setShowQuickIdeas(false);
    setMobileSidebarOpen(false);
  };

  const handleDeleteThread = (threadId: string) => {
    hasUserActedRef.current = true;
    hasHydratedRef.current = true;

    if (activeRequestRef.current?.threadId === threadId) {
      activeRequestRef.current.controller.abort();
      activeRequestRef.current = null;
      setIsSending(false);
      setIsThinking(false);
    }

    const deletedIndex = threads.findIndex((t) => t.id === threadId);
    if (deletedIndex === -1) return;

    const remaining = threads.filter((t) => t.id !== threadId);

    if (remaining.length === 0) {
      const freshDraft = createDraftThread(modelId, reasoningMode);
      setThreads([freshDraft]);
      setActiveThreadId(freshDraft.id);
      setDraft("");
      setErrorBanner(null);
      setShowQuickIdeas(false);
      return;
    }

    setThreads(remaining);
    if (activeThread.id === threadId) {
      const nextThread =
        remaining[Math.min(deletedIndex, remaining.length - 1)];
      setActiveThreadId(nextThread.id);
      setModelId(nextThread.modelId);
      setReasoningMode(
        isCleoReasoningMode(nextThread.reasoningMode)
          ? nextThread.reasoningMode
          : DEFAULT_REASONING_MODE,
      );
      setErrorBanner(null);
      setShowQuickIdeas(false);
    }
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    hasUserActedRef.current = true;
    hasHydratedRef.current = true;
    setErrorBanner(null);
    setShowQuickIdeas(false);
    setDraft("");

    const targetThreadId = activeThread.id;
    const isFirstMessage = activeThread.messages.length === 0;
    const nowIso = new Date().toISOString();

    const userMessage: ChatMessage = {
      id: nextId("user"),
      role: "user",
      content: trimmed,
      createdAt: nowIso,
    };

    const historyPayload = activeThread.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setThreads((prev) =>
      prev.map((thread) =>
        thread.id === targetThreadId
          ? {
              ...thread,
              title: isFirstMessage ? summarizeTitle(trimmed) : thread.title,
              modelId,
              reasoningMode,
              updatedAt: nowIso,
              messages: [...thread.messages, userMessage],
            }
          : thread,
      ),
    );

    const controller = new AbortController();
    activeRequestRef.current = { threadId: targetThreadId, controller };

    setIsSending(true);
    setIsThinking(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          modelId,
          reasoningMode,
          history: historyPayload,
        }),
      });

      if (controller.signal.aborted) return;

      const contentType = response.headers?.get("content-type") ?? "";

      if (!response.ok) {
        const errData = (await response.json().catch(() => null)) as {
          error?: string;
          errorCode?: string;
        } | null;

        if (controller.signal.aborted) return;

        if (errData?.errorCode === "OLLAMA_NOT_CONFIGURED") {
          setErrorBanner({
            message:
              errData.error ?? "Ask a parent to connect Cleo in Settings.",
            needsSettings: true,
          });
          return;
        }

        setErrorBanner({
          message:
            errData?.error ??
            "Oops! Cleo couldn't reach its thinking cap right now. Try sending that again!",
        });
        return;
      }

      if (contentType.includes("application/x-ndjson") && response.body) {
        const assistantId = nextId("cleo");
        const createdAt = new Date().toISOString();
        let hasInsertedAssistant = false;
        let hasReceivedContent = false;
        let receivedError = false;

        const appendDelta = (chunkText: string) => {
          if (!chunkText || controller.signal.aborted) return;
          hasReceivedContent = true;

          if (!hasInsertedAssistant) {
            hasInsertedAssistant = true;
            setIsThinking(false);
            const initialAssistant: ChatMessage = {
              id: assistantId,
              role: "assistant",
              content: chunkText,
              reasoningMode,
              createdAt,
            };
            setThreads((prev) =>
              prev.map((thread) =>
                thread.id === targetThreadId
                  ? {
                      ...thread,
                      updatedAt: createdAt,
                      messages: [...thread.messages, initialAssistant],
                    }
                  : thread,
              ),
            );
            return;
          }

          setThreads((prev) =>
            prev.map((thread) =>
              thread.id === targetThreadId
                ? {
                    ...thread,
                    updatedAt: new Date().toISOString(),
                    messages: thread.messages.map((msg) =>
                      msg.id === assistantId
                        ? { ...msg, content: msg.content + chunkText }
                        : msg,
                    ),
                  }
                : thread,
            ),
          );
        };

        const applySafetyRedirect = (replyText: string) => {
          if (!replyText || controller.signal.aborted) return;
          hasReceivedContent = true;
          setIsThinking(false);

          if (!hasInsertedAssistant) {
            hasInsertedAssistant = true;
            const redirectMessage: ChatMessage = {
              id: assistantId,
              role: "assistant",
              content: replyText,
              safetyRedirect: true,
              reasoningMode,
              createdAt,
            };
            setThreads((prev) =>
              prev.map((thread) =>
                thread.id === targetThreadId
                  ? {
                      ...thread,
                      updatedAt: createdAt,
                      messages: [...thread.messages, redirectMessage],
                    }
                  : thread,
              ),
            );
            return;
          }

          setThreads((prev) =>
            prev.map((thread) =>
              thread.id === targetThreadId
                ? {
                    ...thread,
                    updatedAt: new Date().toISOString(),
                    messages: thread.messages.map((msg) =>
                      msg.id === assistantId
                        ? {
                            ...msg,
                            content: replyText,
                            safetyRedirect: true,
                            thinking: undefined,
                          }
                        : msg,
                    ),
                  }
                : thread,
            ),
          );
        };

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const processLine = (rawLine: string) => {
          const line = rawLine.trim();
          if (!line || controller.signal.aborted) return;
          let event: {
            type?: string;
            text?: string;
            reply?: string;
            message?: string;
          };
          try {
            event = JSON.parse(line) as typeof event;
          } catch {
            return; // Skip malformed lines instead of aborting the reply
          }
          if (event.type === "delta" && typeof event.text === "string") {
            appendDelta(event.text);
          } else if (
            event.type === "safety_redirect" &&
            typeof event.reply === "string"
          ) {
            applySafetyRedirect(event.reply);
          } else if (event.type === "error") {
            receivedError = true;
            setErrorBanner({
              message:
                event.message ??
                "Oops! Cleo couldn't reach Ollama Cloud right now. Try sending that again!",
            });
          }
        };

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done || controller.signal.aborted) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";
            for (const line of lines) {
              processLine(line);
            }
          }
          buffer += decoder.decode();
          if (buffer.trim() && !controller.signal.aborted) {
            processLine(buffer);
          }
        } finally {
          reader.releaseLock();
        }

        if (controller.signal.aborted) return;

        if (!hasReceivedContent && !receivedError) {
          setErrorBanner({
            message:
              "Cleo got an empty reply from Ollama Cloud. Try sending that again!",
          });
        }
        return;
      }

      const data = (await response.json()) as {
        reply: string;
        safetyTriggered?: boolean;
      };

      if (controller.signal.aborted) return;

      const assistantMessage: ChatMessage = {
        id: nextId("cleo"),
        role: "assistant",
        content: data.reply,
        createdAt: new Date().toISOString(),
        safetyRedirect: Boolean(data.safetyTriggered),
      };

      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === targetThreadId
            ? {
                ...thread,
                updatedAt: assistantMessage.createdAt,
                messages: [...thread.messages, assistantMessage],
              }
            : thread,
        ),
      );
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        return;
      }
      setErrorBanner({
        message:
          "Oops! Cleo couldn't reach its thinking cap right now. Try sending that again!",
      });
    } finally {
      if (activeRequestRef.current?.controller === controller) {
        activeRequestRef.current = null;
        setIsSending(false);
        setIsThinking(false);
      }
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  const handleTextareaKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      // On touch mobile keyboards, let Enter insert a newline; tap Send to submit.
      if (isMobile && isTouch) {
        return;
      }
      event.preventDefault();
      // IME-safe enter-to-submit with Safari keyCode 229 fallback
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      formRef.current?.requestSubmit();
    }
  };

  const handleVoiceToggle = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRecognitionAPI =
      win.SpeechRecognition ?? win.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setErrorBanner({
        message:
          "Voice typing isn't available in this browser yet—type your idea to Cleo below!",
      });
      return;
    }

    setErrorBanner(null);
    const recognition = new SpeechRecognitionAPI();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const isEmptyChat = activeThread.messages.length === 0;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-cleo-canvas text-cleo-ink">
      {/* Mobile sidebar backdrop */}
      {mobileSidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/30 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Left Sidebar (260px) */}
      <aside
        aria-label="Chat history"
        onTouchStart={(event) => {
          drawerTouchStartXRef.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const startX = drawerTouchStartXRef.current;
          drawerTouchStartXRef.current = null;
          if (startX === null || !mobileSidebarOpen) return;
          const endX = event.changedTouches[0]?.clientX ?? startX;
          if (endX - startX < -48) {
            setMobileSidebarOpen(false);
          }
        }}
        className={`fixed inset-y-0 left-0 z-40 flex w-[260px] shrink-0 flex-col overscroll-contain rounded-r-2xl border-r border-cleo-border bg-cleo-sidebar pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] shadow-2xl transition-transform duration-200 md:static md:translate-x-0 md:rounded-none md:pt-0 md:pb-0 md:shadow-none ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-4">
          <button
            type="button"
            onClick={handleNewChat}
            className="flex h-10 w-full cursor-pointer touch-manipulation items-center gap-2.5 rounded-[12px] border border-cleo-border bg-cleo-surface px-3.5 text-[13px] font-semibold text-cleo-ink transition-colors hover:border-cleo-blue/40 hover:bg-cleo-tint/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cleo-blue"
          >
            <PlusIcon className="h-3 w-3 shrink-0 text-cleo-ink" />
            <span>New chat</span>
          </button>
        </div>

        <nav
          aria-label="Recent chats"
          className="flex-1 overflow-y-auto px-4 pb-4"
        >
          <p className="mb-2.5 px-2 text-[11px] font-semibold text-cleo-muted">
            Recent chats
          </p>
          <ul className="space-y-1">
            {threads.map((thread) => {
              const isActive = thread.id === activeThread.id;
              const canDelete =
                threads.length > 1 || thread.messages.length > 0;
              const titleId = `${threadListId}-${thread.id}`;
              return (
                <li
                  key={thread.id}
                  className={`group flex min-h-10 items-center gap-1 rounded-[10px] pr-1 transition-colors md:h-9 md:min-h-0 ${
                    isActive
                      ? "bg-cleo-active text-cleo-ink"
                      : "text-cleo-ink hover:bg-cleo-active/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectThread(thread.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex h-full min-w-0 flex-1 cursor-pointer items-center rounded-[10px] px-3 text-left text-[13px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cleo-blue ${
                      isActive ? "font-medium" : "font-normal"
                    }`}
                  >
                    <span id={titleId} className="truncate">
                      {thread.title}
                    </span>
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteThread(thread)}
                      aria-label="Delete chat"
                      aria-describedby={titleId}
                      title="Delete chat"
                      className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-cleo-muted transition-opacity hover:bg-cleo-danger-bg hover:text-cleo-danger focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cleo-blue ${
                        isActive
                          ? "opacity-75 hover:opacity-100"
                          : "opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100"
                      }`}
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Bottom Kid Profile & Parent Settings */}
        <div className="mx-4 border-t border-cleo-border py-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-cleo-blue-solid font-display text-[13px] font-bold text-white"
                aria-hidden="true"
              >
                {USER_PROFILE.initial}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] leading-tight font-semibold text-cleo-ink">
                  {USER_PROFILE.name}, Age {USER_PROFILE.age}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-cleo-muted">
                  <ShieldCheckIcon className="h-3 w-3 shrink-0 text-cleo-blue" />
                  <span>{USER_PROFILE.safetyLabel}</span>
                </p>
              </div>
            </div>

            <Link
              href="/settings"
              aria-label="Parent Settings"
              title="Parent Settings"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-cleo-muted transition-colors hover:bg-cleo-active hover:text-cleo-ink focus-visible:outline-2 focus-visible:outline-cleo-blue"
            >
              <LockIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Canvas */}
      <div className="flex min-w-0 flex-1 flex-col bg-cleo-canvas">
        {/* Top Bar */}
        <header className="flex shrink-0 items-center justify-between gap-1.5 border-b border-cleo-border/60 bg-cleo-canvas/90 px-3 pt-[max(0.625rem,env(safe-area-inset-top,0px))] pb-2.5 backdrop-blur-md md:border-b-0 md:bg-transparent md:px-6 md:py-3.5 md:backdrop-blur-none">
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((prev) => !prev)}
              aria-label="Toggle chat sidebar"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-xl text-cleo-muted transition-colors hover:bg-cleo-active hover:text-cleo-ink focus-visible:outline-2 focus-visible:outline-cleo-blue md:hidden"
            >
              <SidebarIcon className="h-4 w-4" />
            </button>
            <ModelSelector value={modelId} onChange={handleModelChange} />
            <ReasoningSelector
              value={reasoningMode}
              onChange={handleReasoningModeChange}
            />
          </div>

          <ThemeToggle />
        </header>

        {/* Main Scroll Area */}
        <main className="flex flex-1 flex-col overflow-y-auto overscroll-contain px-3.5 sm:px-4 md:px-8">
          {isEmptyChat ? (
            <div className="mx-auto my-auto flex w-full max-w-[616px] flex-col items-center py-4 text-center sm:py-8">
              <CleoMascot size="lg" mood="idle" />

              <h1 className="mt-3.5 font-display text-[23px] leading-tight font-bold tracking-[-0.5px] text-cleo-ink sm:mt-5 sm:text-[28px]">
                Ready to explore, {USER_PROFILE.name}?
              </h1>
              <p className="mt-1.5 text-[13.5px] text-cleo-muted sm:mt-2 sm:text-[14px]">
                Pick an idea below or tell Cleo your own.
              </p>

              {/* 2x2 Starter Prompt Grid */}
              <div className="mt-5 grid w-full grid-cols-1 gap-2.5 sm:mt-8 sm:grid-cols-2 sm:gap-4">
                {STARTER_PROMPTS.map((starter) => (
                  <button
                    key={starter.id}
                    type="button"
                    onClick={() => void sendMessage(starter.label)}
                    className="group flex min-h-[50px] w-full cursor-pointer touch-manipulation items-center gap-3 rounded-[14px] border border-cleo-border bg-cleo-surface px-3 text-left transition-all hover:border-cleo-blue/50 hover:shadow-[0_4px_14px_-4px_rgba(59,130,246,0.2)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cleo-blue sm:h-[58px] sm:px-3.5"
                  >
                    <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] bg-cleo-tint text-cleo-blue transition-transform duration-150 group-hover:scale-105">
                      <FourPointStarIcon className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate text-[13px] font-medium text-cleo-ink">
                      {starter.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div
              className="mx-auto flex w-full max-w-[720px] flex-col gap-5 py-5 sm:gap-7 sm:py-8"
              aria-live="polite"
            >
              {activeThread.messages.map((message) => {
                const isUser = message.role === "user";
                if (isUser) {
                  return (
                    <div key={message.id} className="flex justify-end">
                      <div className="max-w-[88%] rounded-[20px] rounded-br-[6px] bg-cleo-blue-solid px-4 py-3 text-[15px] leading-relaxed text-white shadow-[0_2px_8px_-2px_rgba(59,130,246,0.35)] sm:max-w-[80%] sm:text-[14.5px]">
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={message.id}
                    className="flex items-start gap-2.5 sm:gap-3.5"
                  >
                    <div className="mt-0.5 shrink-0">
                      <CleoMascot size="sm" mood="idle" />
                    </div>

                    <div
                      className={`min-w-0 flex-1 ${
                        message.safetyRedirect
                          ? "rounded-2xl border border-cleo-blue/25 bg-cleo-tint/70 px-4 py-3"
                          : "pt-0.5"
                      }`}
                    >
                      {message.safetyRedirect && (
                        <p className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-cleo-surface px-2.5 py-0.5 text-[11px] font-semibold text-cleo-blue-strong">
                          <ShieldCheckIcon className="h-3 w-3" />
                          Kid-Safe Helper
                        </p>
                      )}
                      {message.content.length > 0 && (
                        <MarkdownMessage content={message.content} />
                      )}
                    </div>
                  </div>
                );
              })}

              {isThinking && (
                <div className="flex items-center gap-3.5">
                  <CleoMascot size="sm" mood="thinking" />
                  <p className="text-[14px] text-cleo-muted">
                    Cleo is thinking…
                  </p>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Bottom Composer */}
        <footer className="shrink-0 px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:px-4 sm:pb-5 md:px-8">
          <div className="mx-auto w-full max-w-[720px]">
            {errorBanner && (
              <div
                role="status"
                className="mb-2.5 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-cleo-border bg-cleo-tint px-3.5 py-2 text-center text-[12.5px] text-cleo-ink"
              >
                <span>{errorBanner.message}</span>
                {errorBanner.needsSettings && (
                  <Link
                    href="/settings"
                    className="inline-flex items-center gap-1 rounded-full bg-cleo-surface px-2.5 py-0.5 text-[12px] font-semibold text-cleo-blue-strong shadow-2xs transition-colors hover:bg-cleo-active focus-visible:outline-2 focus-visible:outline-cleo-blue"
                  >
                    <LockIcon className="h-3 w-3" />
                    Parent Settings
                  </Link>
                )}
              </div>
            )}

            {showQuickIdeas && (
              <div
                aria-label="Quick prompt ideas"
                className="mb-2.5 flex flex-wrap gap-2 rounded-2xl border border-cleo-border bg-cleo-surface-elevated p-2.5 shadow-xs"
              >
                {QUICK_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => void sendMessage(idea)}
                    className="cursor-pointer touch-manipulation rounded-full border border-cleo-border bg-cleo-sidebar px-3 py-1.5 text-[12px] font-medium text-cleo-ink transition-colors hover:border-cleo-blue/50 hover:bg-cleo-tint focus-visible:outline-2 focus-visible:outline-cleo-blue"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            )}

            <form
              ref={formRef}
              onSubmit={handleSubmit}
              className="flex min-h-[52px] items-center gap-1.5 rounded-[28px] border border-cleo-border bg-cleo-surface py-2 pr-2 pl-2.5 shadow-[0_4px_16px_-8px_var(--cleo-shadow)] transition-all focus-within:border-cleo-blue focus-within:ring-2 focus-within:ring-cleo-blue/15 sm:min-h-[56px] sm:gap-2.5 sm:pr-2.5 sm:pl-4 sm:shadow-none"
            >
              <button
                type="button"
                onClick={() => setShowQuickIdeas((prev) => !prev)}
                aria-label="More prompt ideas"
                aria-expanded={showQuickIdeas}
                className={`flex h-9 w-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full text-cleo-muted transition-colors hover:bg-cleo-active hover:text-cleo-ink focus-visible:outline-2 focus-visible:outline-cleo-blue sm:h-8 sm:w-8 ${
                  showQuickIdeas ? "bg-cleo-tint text-cleo-blue" : ""
                }`}
              >
                <PlusIcon className="h-3 w-3" />
              </button>

              <label htmlFor="cleo-chat-input" className="sr-only">
                Ask Cleo anything
              </label>
              <textarea
                ref={textareaRef}
                id="cleo-chat-input"
                rows={1}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleTextareaKeyDown}
                maxLength={MAX_MESSAGE_CHARS}
                placeholder="Once upon a time..."
                disabled={isSending}
                className="cleo-composer-textarea bg-transparent py-1 text-[16px] leading-6 text-cleo-ink placeholder:text-cleo-muted focus:outline-none disabled:opacity-60 sm:text-[15px]"
              />

              <button
                type="button"
                onClick={handleVoiceToggle}
                aria-label={isListening ? "Stop voice input" : "Voice input"}
                aria-pressed={isListening}
                className={`flex h-9 w-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-cleo-blue sm:h-8 sm:w-8 ${
                  isListening
                    ? "bg-cleo-tint text-cleo-blue"
                    : "text-cleo-muted hover:bg-cleo-active hover:text-cleo-ink"
                }`}
              >
                <MicIcon className="h-4 w-4" />
              </button>

              <button
                type="submit"
                aria-label="Send message"
                disabled={isSending || draft.trim().length === 0}
                className="flex h-9 w-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-cleo-blue-solid text-white transition-all hover:bg-cleo-blue-solid-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cleo-blue disabled:cursor-not-allowed disabled:opacity-50"
              >
                <SendArrowIcon className="h-3.5 w-3.5" />
              </button>
            </form>

            <p className="mt-2 text-center text-[11px] leading-snug text-cleo-muted sm:mt-3">
              Cleo is an AI, and it might make some mistakes, so please check
              important facts!
            </p>
          </div>
        </footer>
      </div>

      <DeleteChatDialog
        thread={pendingDeleteThread}
        onConfirm={handleDeleteThread}
        onClose={() => setPendingDeleteThread(null)}
      />
    </div>
  );
}
