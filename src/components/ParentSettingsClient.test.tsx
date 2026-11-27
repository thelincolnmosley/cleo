import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ParentSettingsClient } from "./ParentSettingsClient";

describe("ParentSettingsClient", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("guides first-time parent PIN setup and unlocks settings", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ hasPin: true, pinFromEnv: false, unlocked: true }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            endpoints: {
              ollamaCloud: {
                configured: false,
                source: "none",
                keyHint: null,
                updatedAt: null,
                baseUrl: "https://ollama.com/api",
                model: "gemma4:31b",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    render(
      <ParentSettingsClient
        initialHasPin={false}
        initialPinFromEnv={false}
        initialUnlocked={false}
        initialOllama={null}
      />,
    );

    expect(
      screen.getByRole("heading", { name: /create a parent pin/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^parent pin/i), {
      target: { value: "2468" },
    });
    fireEvent.change(screen.getByLabelText(/confirm parent pin/i), {
      target: { value: "2468" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /set pin & continue/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /ollama cloud/i }),
      ).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/parent/setup",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("shows locked gate when PIN exists, saves API key, tests connection, and locks", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ hasPin: true, pinFromEnv: false, unlocked: true }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            endpoints: {
              ollamaCloud: {
                configured: false,
                source: "none",
                keyHint: null,
                updatedAt: null,
                baseUrl: "https://ollama.com/api",
                model: "gemma4:31b",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            endpoints: {
              ollamaCloud: {
                configured: true,
                source: "settings",
                keyHint: "••••9999",
                updatedAt: "2026-11-27T03:00:00.000Z",
                baseUrl: "https://ollama.com/api",
                model: "gemma4:31b",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            message: "Connected to Ollama Cloud (gemma4:31b ready).",
            latencyMs: 120,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ unlocked: false }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(
      <ParentSettingsClient
        initialHasPin={true}
        initialPinFromEnv={false}
        initialUnlocked={false}
        initialOllama={null}
      />,
    );

    expect(
      screen.getByRole("heading", { name: /parent settings locked/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/parent pin/i), {
      target: { value: "2468" },
    });
    fireEvent.click(screen.getByRole("button", { name: /unlock settings/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /ollama cloud/i }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/ollama cloud api key/i), {
      target: { value: "ollama_key_test_9999" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save api key/i }));

    await waitFor(() => {
      expect(screen.getByText(/••••9999/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /test connection/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/connected to ollama cloud \(gemma4:31b ready\)/i),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /^lock$/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /parent settings locked/i }),
      ).toBeInTheDocument();
    });
  });
});
