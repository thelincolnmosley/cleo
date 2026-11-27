import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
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
    const modelOptions = screen.getAllByRole("menuitemradio", { hidden: true });
    expect(modelOptions).toHaveLength(1);
    expect(modelOptions[0]).toHaveTextContent(/gemma 4 31b/i);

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
});
