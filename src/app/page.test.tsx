import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

describe("Cleo web app prototype", () => {
  beforeEach(() => {
    window.localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders the Cleo welcome state with single Gemma 4 31B model and Parent Settings link", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", { name: /ready to explore, grant\?/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/pick an idea below or tell cleo your own\./i),
    ).toBeInTheDocument();

    // Starter prompt cards
    expect(
      screen.getByRole("button", { name: /story about a tiny cloud/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /invent a friendly monster/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /tell a silly joke/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /why do dogs wag tails\?/i }),
    ).toBeInTheDocument();

    // Sidebar recent chats, kid profile, and Parent Settings entry
    expect(
      screen.getByRole("button", { name: /a cloud who lost its rain/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /why do cats purr\?/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/grant, age 10/i)).toBeInTheDocument();
    expect(screen.getByText(/kid-safe active/i)).toBeInTheDocument();

    const settingsLink = screen.getByRole("link", { name: /parent settings/i });
    expect(settingsLink).toHaveAttribute("href", "/settings");

    // Model selector has only Gemma 4 31B
    const modelButton = screen.getByRole("button", { name: /gemma 4 31b/i });
    expect(modelButton).toBeInTheDocument();
    fireEvent.click(modelButton);
    const modelGroup = screen.getByRole("group", {
      name: /choose cleo mode/i,
      hidden: true,
    });
    const modelOptions = within(modelGroup).getAllByRole("menuitemradio", {
      hidden: true,
    });
    expect(modelOptions).toHaveLength(1);
    expect(modelOptions[0]).toHaveTextContent(/gemma 4 31b/i);

    // Reasoning selector renders next to the model selector defaulting to Thinking
    const reasoningButton = screen.getByRole("button", {
      name: /reasoning mode:\s*thinking/i,
    });
    expect(reasoningButton).toBeInTheDocument();
    fireEvent.click(reasoningButton);
    const reasoningGroup = screen.getByRole("group", {
      name: /choose reasoning mode/i,
      hidden: true,
    });
    const reasoningOptions = within(reasoningGroup).getAllByRole(
      "menuitemradio",
      { hidden: true },
    );
    expect(reasoningOptions).toHaveLength(2);
    expect(reasoningOptions.map((o) => o.textContent)).toEqual([
      expect.stringMatching(/fast/i),
      expect.stringMatching(/thinking/i),
    ]);

    expect(
      screen.getByPlaceholderText(/once upon a time\.\.\./i),
    ).toBeInTheDocument();
  });

  it("switches to a recent chat and starts a new chat cleanly", () => {
    render(<Home />);

    fireEvent.click(
      screen.getByRole("button", { name: /why do cats purr\?/i }),
    );
    expect(
      screen.getByText(/cats purr by vibrating the muscles/i),
    ).toBeInTheDocument();

    const newChatButtons = screen.getAllByRole("button", {
      name: /^new chat$/i,
    });
    fireEvent.click(newChatButtons[0]);

    expect(
      screen.getByRole("heading", { name: /ready to explore, grant\?/i }),
    ).toBeInTheDocument();
  });

  it("streams a starter prompt reply progressively from /api/chat", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ type: "delta", text: "Once upon a time, " })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ type: "delta", text: "a tiny cloud named Nimbus floated by!" })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(`${JSON.stringify({ type: "done" })}\n`),
        );
        controller.close();
      },
    });

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { "Content-Type": "application/x-ndjson" },
      }),
    );

    render(<Home />);

    fireEvent.click(
      screen.getByRole("button", { name: /story about a tiny cloud/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(
          /once upon a time, a tiny cloud named nimbus floated by!/i,
        ),
      ).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/chat",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("prompts to ask a parent when Ollama Cloud is not configured", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          errorCode: "OLLAMA_NOT_CONFIGURED",
          error: "Ask a parent to connect Cleo in Settings.",
        }),
        {
          status: 503,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    render(<Home />);

    fireEvent.click(
      screen.getByRole("button", { name: /story about a tiny cloud/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/ask a parent to connect cleo in settings\./i),
      ).toBeInTheDocument();
    });
  });

  it("does not submit on Enter while IME composition is active (keyCode 229)", () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    render(<Home />);

    const textarea = screen.getByLabelText(/ask cleo anything/i);
    fireEvent.change(textarea, { target: { value: "Hello Cleo" } });
    fireEvent.keyDown(textarea, { key: "Enter", keyCode: 229 });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cancels and confirms deleting an inactive chat and persists to localStorage", async () => {
    render(<Home />);

    const catsButton = screen.getByRole("button", {
      name: /why do cats purr\?/i,
    });
    const catsRow = catsButton.closest("li");
    expect(catsRow).not.toBeNull();

    // Open confirmation dialog and cancel with "Keep chat"
    fireEvent.click(
      within(catsRow as HTMLElement).getByRole("button", {
        name: /delete chat/i,
      }),
    );
    const dialog = screen.getByRole("dialog", { name: /delete this chat\?/i });
    expect(dialog).toBeVisible();
    expect(within(dialog).getByText(/why do cats purr\?/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: /keep chat/i }));
    expect(
      screen.getByRole("button", { name: /why do cats purr\?/i }),
    ).toBeInTheDocument();

    // Open again and confirm deletion
    fireEvent.click(
      within(catsRow as HTMLElement).getByRole("button", {
        name: /delete chat/i,
      }),
    );
    const reopenedDialog = screen.getByRole("dialog", {
      name: /delete this chat\?/i,
    });
    fireEvent.click(
      within(reopenedDialog).getByRole("button", { name: /delete chat/i }),
    );

    expect(
      screen.queryByRole("button", { name: /why do cats purr\?/i }),
    ).not.toBeInTheDocument();

    await waitFor(() => {
      const saved = JSON.parse(
        window.localStorage.getItem("cleo-prototype-threads-v1") ?? "[]",
      ) as Array<{ title: string }>;
      expect(saved.map((t) => t.title)).toEqual([
        "New chat",
        "A cloud who lost its rain",
      ]);
    });
  });

  it("switches to a remaining chat when deleting the currently active chat", () => {
    render(<Home />);

    const catsButton = screen.getByRole("button", {
      name: /why do cats purr\?/i,
    });
    fireEvent.click(catsButton);
    expect(
      screen.getByText(/cats purr by vibrating the muscles/i),
    ).toBeInTheDocument();

    const catsRow = catsButton.closest("li") as HTMLElement;
    fireEvent.click(
      within(catsRow).getByRole("button", { name: /delete chat/i }),
    );
    const dialog = screen.getByRole("dialog", { name: /delete this chat\?/i });
    fireEvent.click(
      within(dialog).getByRole("button", { name: /delete chat/i }),
    );

    expect(
      screen.queryByRole("button", { name: /why do cats purr\?/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/high above maple hill floated pip/i),
    ).toBeInTheDocument();
  });

  it("resets to a fresh welcome screen when deleting all chats including the last non-empty chat", async () => {
    render(<Home />);

    const deleteButtons = () =>
      screen.getAllByRole("button", { name: /^delete chat$/i });

    // Delete all 3 initial threads ("New chat", "A cloud who lost its rain", "Why do cats purr?")
    for (let i = 0; i < 3; i += 1) {
      fireEvent.click(deleteButtons()[0]);
      const dialog = screen.getByRole("dialog", {
        name: /delete this chat\?/i,
      });
      fireEvent.click(
        within(dialog).getByRole("button", { name: /delete chat/i }),
      );
    }

    expect(
      screen.getByRole("heading", { name: /ready to explore, grant\?/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^new chat$/i })).toHaveLength(
      2,
    );
    // Single empty draft should not have a delete button
    expect(
      screen.queryByRole("button", { name: /^delete chat$/i }),
    ).not.toBeInTheDocument();

    await waitFor(() => {
      const saved = JSON.parse(
        window.localStorage.getItem("cleo-prototype-threads-v1") ?? "[]",
      ) as Array<{ title: string; messages: unknown[] }>;
      expect(saved).toHaveLength(1);
      expect(saved[0].title).toBe("New chat");
      expect(saved[0].messages).toEqual([]);
    });
  });

  it("aborts an in-flight request when its chat is deleted without showing an error banner", async () => {
    let capturedSignal: AbortSignal | undefined;

    vi.spyOn(globalThis, "fetch").mockImplementationOnce(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          capturedSignal = init?.signal ?? undefined;
          capturedSignal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    );

    render(<Home />);

    fireEvent.click(
      screen.getByRole("button", { name: /story about a tiny cloud/i }),
    );

    expect(screen.getByText(/cleo is thinking…/i)).toBeInTheDocument();

    const activeRow = screen
      .getByRole("button", {
        name: /story about a tiny cloud/i,
        current: "page",
      })
      .closest("li") as HTMLElement;
    fireEvent.click(
      within(activeRow).getByRole("button", { name: /delete chat/i }),
    );
    const dialog = screen.getByRole("dialog", { name: /delete this chat\?/i });
    fireEvent.click(
      within(dialog).getByRole("button", { name: /delete chat/i }),
    );

    expect(capturedSignal?.aborted).toBe(true);
    await waitFor(() => {
      expect(screen.queryByText(/cleo is thinking…/i)).not.toBeInTheDocument();
    });
    expect(
      screen.queryByText(/couldn't reach its thinking cap/i),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText(/ask cleo anything/i)).not.toBeDisabled();
  });

  it("changes reasoning mode, persists per thread, and sends it to /api/chat", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        `${JSON.stringify({ type: "delta", text: "Zoom! Fast answer." })}\n${JSON.stringify({ type: "done" })}\n`,
        {
          status: 200,
          headers: { "Content-Type": "application/x-ndjson" },
        },
      ),
    );

    render(<Home />);

    // Switch active draft thread to Fast
    const reasoningTrigger = screen.getByRole("button", {
      name: /reasoning mode:\s*thinking/i,
    });
    fireEvent.click(reasoningTrigger);
    const reasoningGroup = screen.getByRole("group", {
      name: /choose reasoning mode/i,
      hidden: true,
    });
    fireEvent.click(
      within(reasoningGroup).getByRole("menuitemradio", {
        name: /fast/i,
        hidden: true,
      }),
    );

    expect(
      screen.getByRole("button", { name: /reasoning mode:\s*fast/i }),
    ).toBeInTheDocument();

    // Persisted on the active thread in localStorage
    await waitFor(() => {
      const saved = JSON.parse(
        window.localStorage.getItem("cleo-prototype-threads-v1") ?? "[]",
      ) as Array<{ id: string; reasoningMode?: string }>;
      expect(saved[0]?.reasoningMode).toBe("fast");
    });

    // Switching to another thread restores its saved reasoningMode ("thinking")
    fireEvent.click(
      screen.getByRole("button", { name: /why do cats purr\?/i }),
    );
    expect(
      screen.getByRole("button", { name: /reasoning mode:\s*thinking/i }),
    ).toBeInTheDocument();

    // Switching back to the first thread restores "fast" and sends it on submit
    const newChatButtons = screen.getAllByRole("button", {
      name: /^new chat$/i,
    });
    fireEvent.click(newChatButtons[1]);
    expect(
      screen.getByRole("button", { name: /reasoning mode:\s*fast/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /tell a silly joke/i }));

    await waitFor(() => {
      expect(screen.getByText(/zoom! fast answer\./i)).toBeInTheDocument();
    });

    const sentBody = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"),
    ) as { reasoningMode?: string };
    expect(sentBody.reasoningMode).toBe("fast");
  });

  it("never renders raw thinking traces in the UI even if present in stream or storage", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ type: "thinking", text: "First, think about rainbows." })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ type: "delta", text: "Rainbows are light bent by raindrops!" })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(`${JSON.stringify({ type: "done" })}\n`),
        );
        controller.close();
      },
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { "Content-Type": "application/x-ndjson" },
      }),
    );

    const { container } = render(<Home />);

    const textarea = screen.getByLabelText(/ask cleo anything/i);
    fireEvent.change(textarea, { target: { value: "How do rainbows work?" } });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/rainbows are light bent by raindrops!/i),
      ).toBeInTheDocument();
    });

    expect(screen.queryByText(/cleo's thinking/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/first, think about rainbows\./i),
    ).not.toBeInTheDocument();
    expect(container.querySelector("details")).toBeNull();
  });

  it("replaces partial streamed content when a safety_redirect event arrives", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ type: "delta", text: "Partial draft " })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({
              type: "safety_redirect",
              reply:
                "That's not something I can help with here—Cleo is built to keep things fun, safe, and kid-friendly!",
              reason: "unsafe-topic",
            })}\n`,
          ),
        );
        controller.close();
      },
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { "Content-Type": "application/x-ndjson" },
      }),
    );

    render(<Home />);

    const textarea = screen.getByLabelText(/ask cleo anything/i);
    fireEvent.change(textarea, { target: { value: "Tell me something" } });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          /cleo is built to keep things fun, safe, and kid-friendly/i,
        ),
      ).toBeInTheDocument();
    });

    expect(screen.getByText(/kid-safe helper/i)).toBeInTheDocument();
    expect(screen.queryByText(/partial draft/i)).not.toBeInTheDocument();
  });
});
