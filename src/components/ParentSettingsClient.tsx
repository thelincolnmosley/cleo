"use client";

import Link from "next/link";
import { useState } from "react";
import type { OllamaCloudPublicStatus } from "@/lib/server/settings-store";
import { CleoMascot } from "./CleoMascot";
import { ArrowLeftIcon, CloudIcon, LockIcon, ShieldCheckIcon } from "./Icons";

export interface InitialOllamaEndpointState extends OllamaCloudPublicStatus {
  baseUrl: string;
  model: string;
}

interface ParentSettingsClientProps {
  initialHasPin: boolean;
  initialPinFromEnv: boolean;
  initialUnlocked: boolean;
  initialOllama: InitialOllamaEndpointState | null;
}

export function ParentSettingsClient({
  initialHasPin,
  initialPinFromEnv,
  initialUnlocked,
  initialOllama,
}: ParentSettingsClientProps) {
  const [hasPin, setHasPin] = useState(initialHasPin);
  const [pinFromEnv, setPinFromEnv] = useState(initialPinFromEnv);
  const [unlocked, setUnlocked] = useState(initialUnlocked);
  const [ollama, setOllama] = useState<InitialOllamaEndpointState | null>(
    initialOllama,
  );

  // Setup PIN state
  const [setupPin, setSetupPin] = useState("");
  const [setupConfirmPin, setSetupConfirmPin] = useState("");

  // Unlock PIN state
  const [unlockPin, setUnlockPin] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Ollama Cloud form state
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [endpointNotice, setEndpointNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  // Change PIN state
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmNewPin, setConfirmNewPin] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const [pinNotice, setPinNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const loadSettings = async () => {
    const res = await fetch("/api/settings", { method: "GET" });
    if (res.status === 401) {
      setUnlocked(false);
      setOllama(null);
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as {
        endpoints: { ollamaCloud: InitialOllamaEndpointState };
      };
      setOllama(data.endpoints.ollamaCloud);
    }
  };

  const handleSetupPin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError(null);

    if (!/^\d{4,6}$/.test(setupPin)) {
      setAuthError("Parent PIN must be 4 to 6 digits.");
      return;
    }
    if (setupPin !== setupConfirmPin) {
      setAuthError("PINs do not match.");
      return;
    }

    setAuthBusy(true);
    try {
      const res = await fetch("/api/parent/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: setupPin }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAuthError(data.error ?? "Could not create Parent PIN.");
        return;
      }

      setHasPin(true);
      setPinFromEnv(false);
      setUnlocked(true);
      setSetupPin("");
      setSetupConfirmPin("");
      await loadSettings();
    } catch {
      setAuthError("Could not reach the server. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUnlock = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError(null);
    setAuthBusy(true);

    try {
      const res = await fetch("/api/parent/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: unlockPin }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAuthError(data.error ?? "Incorrect Parent PIN.");
        return;
      }

      setUnlocked(true);
      setUnlockPin("");
      await loadSettings();
    } catch {
      setAuthError("Could not reach the server. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLock = async () => {
    setAuthBusy(true);
    try {
      await fetch("/api/parent/lock", { method: "POST" });
    } catch {
      // Lock locally even if the request fails; the session expires anyway
    } finally {
      setUnlocked(false);
      setOllama(null);
      setApiKeyInput("");
      setEndpointNotice(null);
      setPinNotice(null);
      setAuthBusy(false);
    }
  };

  const handleSaveApiKey = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEndpointNotice(null);
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setEndpointNotice({
        tone: "error",
        text: "Paste an Ollama Cloud API key before saving.",
      });
      return;
    }

    setSaveBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ollamaCloudApiKey: trimmed }),
      });
      if (res.status === 401) {
        setUnlocked(false);
        return;
      }
      const data = (await res.json()) as {
        error?: string;
        endpoints?: { ollamaCloud: InitialOllamaEndpointState };
      };
      if (!res.ok || !data.endpoints) {
        setEndpointNotice({
          tone: "error",
          text: data.error ?? "Could not save the API key.",
        });
        return;
      }

      setOllama(data.endpoints.ollamaCloud);
      setApiKeyInput("");
      setEndpointNotice({
        tone: "success",
        text: "Ollama Cloud API key saved on the server.",
      });
    } catch {
      setEndpointNotice({
        tone: "error",
        text: "Could not save the API key. Try again.",
      });
    } finally {
      setSaveBusy(false);
    }
  };

  const handleRemoveApiKey = async () => {
    setEndpointNotice(null);
    setSaveBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ollamaCloudApiKey: null }),
      });
      if (res.status === 401) {
        setUnlocked(false);
        return;
      }
      const data = (await res.json()) as {
        error?: string;
        endpoints?: { ollamaCloud: InitialOllamaEndpointState };
      };
      if (res.ok && data.endpoints) {
        setOllama(data.endpoints.ollamaCloud);
        setEndpointNotice({
          tone: "success",
          text: "Saved Ollama Cloud API key removed.",
        });
      } else {
        setEndpointNotice({
          tone: "error",
          text: data.error ?? "Could not remove the API key.",
        });
      }
    } catch {
      setEndpointNotice({
        tone: "error",
        text: "Could not remove the API key. Try again.",
      });
    } finally {
      setSaveBusy(false);
    }
  };

  const handleTestConnection = async () => {
    setEndpointNotice(null);
    setTestBusy(true);
    try {
      const trimmed = apiKeyInput.trim();
      const res = await fetch("/api/settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(trimmed ? { apiKey: trimmed } : {}),
      });
      if (res.status === 401) {
        setUnlocked(false);
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        latencyMs?: number;
      };

      if (res.ok && data.ok) {
        const timing =
          typeof data.latencyMs === "number" ? ` (${data.latencyMs}ms)` : "";
        setEndpointNotice({
          tone: "success",
          text: `${data.message ?? "Connected to Ollama Cloud."}${timing}`,
        });
      } else {
        setEndpointNotice({
          tone: "error",
          text: data.message ?? "Connection test failed.",
        });
      }
    } catch {
      setEndpointNotice({
        tone: "error",
        text: "Could not run connection test. Please try again.",
      });
    } finally {
      setTestBusy(false);
    }
  };

  const handleChangePin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPinNotice(null);

    if (!/^\d{4,6}$/.test(newPin)) {
      setPinNotice({
        tone: "error",
        text: "New Parent PIN must be 4 to 6 digits.",
      });
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinNotice({ tone: "error", text: "New PINs do not match." });
      return;
    }

    setPinBusy(true);
    try {
      const res = await fetch("/api/parent/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        errorCode?: string;
      };
      if (res.status === 401 && data.errorCode === "SESSION_LOCKED") {
        setUnlocked(false);
        setOllama(null);
        return;
      }
      if (!res.ok) {
        setPinNotice({
          tone: "error",
          text: data.error ?? "Could not update Parent PIN.",
        });
        return;
      }

      setPinFromEnv(false);
      setCurrentPin("");
      setNewPin("");
      setConfirmNewPin("");
      setPinNotice({ tone: "success", text: "Parent PIN updated." });
    } catch {
      setPinNotice({
        tone: "error",
        text: "Could not update Parent PIN. Try again.",
      });
    } finally {
      setPinBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#fcfdff] text-[#0f172a]">
      <header className="border-b border-[#e1eaf6] bg-white/80 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[760px] items-center justify-between px-4 py-3.5 md:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold text-[#52637a] transition-colors hover:bg-[#edf3fb] hover:text-[#0f172a] focus-visible:outline-2 focus-visible:outline-[#3b82f6]"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            <span>Back to Cleo</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff6ff] px-3 py-1 text-[12px] font-semibold text-[#2563eb]">
              <LockIcon className="h-3.5 w-3.5" />
              Parent Only
            </span>
            {unlocked && (
              <button
                type="button"
                onClick={() => void handleLock()}
                disabled={authBusy}
                className="cursor-pointer rounded-xl border border-[#e1eaf6] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0f172a] transition-colors hover:border-[#3b82f6]/40 hover:bg-[#f6f9fd] focus-visible:outline-2 focus-visible:outline-[#3b82f6] disabled:opacity-50"
              >
                Lock
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[760px] px-4 py-10 md:px-6">
        {!hasPin ? (
          <section className="mx-auto max-w-[440px] rounded-[20px] border border-[#e1eaf6] bg-white p-7 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)]">
            <div className="flex flex-col items-center text-center">
              <CleoMascot size="sm" mood="idle" />
              <h1 className="mt-4 font-display text-[22px] font-bold text-[#0f172a]">
                Create a Parent PIN
              </h1>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#52637a]">
                Lock Cleo&apos;s settings so only a parent or grown-up can
                manage AI endpoints and API keys.
              </p>
            </div>

            <form onSubmit={handleSetupPin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="setup-pin"
                  className="block text-[12.5px] font-semibold text-[#0f172a]"
                >
                  Parent PIN (4–6 digits)
                </label>
                <input
                  id="setup-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,6}"
                  maxLength={6}
                  autoComplete="new-password"
                  value={setupPin}
                  onChange={(e) =>
                    setSetupPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="••••"
                  required
                  className="mt-1.5 w-full rounded-[12px] border border-[#e1eaf6] bg-[#fcfdff] px-3.5 py-2.5 text-[15px] tracking-[0.25em] text-[#0f172a] focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/15 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="setup-confirm-pin"
                  className="block text-[12.5px] font-semibold text-[#0f172a]"
                >
                  Confirm Parent PIN
                </label>
                <input
                  id="setup-confirm-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,6}"
                  maxLength={6}
                  autoComplete="new-password"
                  value={setupConfirmPin}
                  onChange={(e) =>
                    setSetupConfirmPin(
                      e.target.value.replace(/\D/g, "").slice(0, 6),
                    )
                  }
                  placeholder="••••"
                  required
                  className="mt-1.5 w-full rounded-[12px] border border-[#e1eaf6] bg-[#fcfdff] px-3.5 py-2.5 text-[15px] tracking-[0.25em] text-[#0f172a] focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/15 focus:outline-none"
                />
              </div>

              {authError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700"
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full cursor-pointer rounded-[12px] bg-[#3b82f6] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#2563eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {authBusy ? "Saving PIN…" : "Set PIN & Continue"}
              </button>
            </form>
          </section>
        ) : !unlocked ? (
          <section className="mx-auto max-w-[440px] rounded-[20px] border border-[#e1eaf6] bg-white p-7 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)]">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eff6ff] text-[#3b82f6]">
                <LockIcon className="h-5 w-5" />
              </div>
              <h1 className="mt-4 font-display text-[22px] font-bold text-[#0f172a]">
                Parent Settings Locked
              </h1>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#52637a]">
                Enter your Parent PIN to configure Cleo&apos;s AI endpoints.
              </p>
            </div>

            <form onSubmit={handleUnlock} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="unlock-pin"
                  className="block text-[12.5px] font-semibold text-[#0f172a]"
                >
                  Parent PIN
                </label>
                <input
                  id="unlock-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="current-password"
                  value={unlockPin}
                  onChange={(e) =>
                    setUnlockPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="••••"
                  required
                  className="mt-1.5 w-full rounded-[12px] border border-[#e1eaf6] bg-[#fcfdff] px-3.5 py-2.5 text-[15px] tracking-[0.25em] text-[#0f172a] focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/15 focus:outline-none"
                />
              </div>

              {authError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700"
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy || unlockPin.length < 4}
                className="w-full cursor-pointer rounded-[12px] bg-[#3b82f6] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#2563eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {authBusy ? "Unlocking…" : "Unlock Settings"}
              </button>
            </form>
          </section>
        ) : (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-[26px] font-bold tracking-[-0.4px] text-[#0f172a]">
                Parent Settings
              </h1>
              <p className="mt-1 text-[14px] text-[#52637a]">
                Connect Cleo to an AI endpoint. API keys are stored only on the
                server and never shared with the browser.
              </p>
            </div>

            {/* Ollama Cloud Endpoint Card */}
            <section
              aria-labelledby="ollama-cloud-heading"
              className="rounded-[20px] border border-[#e1eaf6] bg-white p-6 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.06)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eff6ff] text-[#3b82f6]">
                    <CloudIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2
                      id="ollama-cloud-heading"
                      className="font-display text-[17px] font-bold text-[#0f172a]"
                    >
                      Ollama Cloud
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#52637a]">
                      Connect Cleo to Gemma 4 31B via Ollama Cloud.
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                    ollama?.configured
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-[#f1f5f9] text-[#52637a]"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      ollama?.configured ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                  />
                  {ollama?.configured ? "Connected" : "Not connected"}
                </span>
              </div>

              <dl className="mt-5 grid grid-cols-1 gap-3 rounded-[14px] border border-[#e1eaf6] bg-[#f6f9fd] p-3.5 text-[12.5px] sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-[#52637a]">Endpoint</dt>
                  <dd className="mt-0.5 font-mono text-[#0f172a]">
                    {ollama?.baseUrl ?? "https://ollama.com/api"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-[#52637a]">Active Model</dt>
                  <dd className="mt-0.5 font-medium text-[#0f172a]">
                    Gemma 4 31B{" "}
                    <span className="font-mono text-[#52637a]">
                      ({ollama?.model ?? "gemma4:31b"})
                    </span>
                  </dd>
                </div>
              </dl>

              {ollama?.configured && (
                <p className="mt-3.5 flex items-center gap-1.5 text-[12.5px] text-[#52637a]">
                  <ShieldCheckIcon className="h-3.5 w-3.5 text-[#3b82f6]" />
                  <span>
                    API key configured ({ollama.keyHint ?? "••••"}) via{" "}
                    {ollama.source === "env"
                      ? "OLLAMA_API_KEY environment variable"
                      : "Parent Settings"}
                    .
                  </span>
                </p>
              )}

              <form onSubmit={handleSaveApiKey} className="mt-5 space-y-3.5">
                <div>
                  <label
                    htmlFor="ollama-api-key"
                    className="block text-[12.5px] font-semibold text-[#0f172a]"
                  >
                    Ollama Cloud API Key
                  </label>
                  <input
                    id="ollama-api-key"
                    type="password"
                    autoComplete="off"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={
                      ollama?.configured
                        ? "Enter a new key to replace the saved key"
                        : "Paste your Ollama Cloud API key"
                    }
                    className="mt-1.5 w-full rounded-[12px] border border-[#e1eaf6] bg-[#fcfdff] px-3.5 py-2.5 font-mono text-[13.5px] text-[#0f172a] placeholder:font-sans placeholder:text-[#52637a]/80 focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/15 focus:outline-none"
                  />
                </div>

                {endpointNotice && (
                  <p
                    role="status"
                    className={`rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
                      endpointNotice.tone === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                  >
                    {endpointNotice.text}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={saveBusy || apiKeyInput.trim().length === 0}
                    className="cursor-pointer rounded-[12px] bg-[#3b82f6] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#2563eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saveBusy ? "Saving…" : "Save API Key"}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleTestConnection()}
                    disabled={
                      testBusy ||
                      (!ollama?.configured && apiKeyInput.trim().length === 0)
                    }
                    className="cursor-pointer rounded-[12px] border border-[#e1eaf6] bg-white px-4 py-2 text-[13px] font-semibold text-[#0f172a] transition-colors hover:border-[#3b82f6]/40 hover:bg-[#f6f9fd] focus-visible:outline-2 focus-visible:outline-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {testBusy ? "Testing…" : "Test Connection"}
                  </button>

                  {ollama?.source === "settings" && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveApiKey()}
                      disabled={saveBusy}
                      className="ml-auto cursor-pointer rounded-[12px] px-3 py-2 text-[12.5px] font-medium text-rose-600 transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-rose-500 disabled:opacity-50"
                    >
                      Remove Key
                    </button>
                  )}
                </div>
              </form>
            </section>

            {/* Change Parent PIN Card */}
            <section
              aria-labelledby="parent-pin-heading"
              className="rounded-[20px] border border-[#e1eaf6] bg-white p-6 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.06)]"
            >
              <h2
                id="parent-pin-heading"
                className="font-display text-[17px] font-bold text-[#0f172a]"
              >
                Change Parent PIN
              </h2>
              <p className="mt-0.5 text-[13px] text-[#52637a]">
                {pinFromEnv
                  ? "Currently using CLEO_PARENT_PIN from your environment. Saving a new PIN here will override it."
                  : "Update the 4–6 digit PIN required to unlock Parent Settings."}
              </p>

              <form onSubmit={handleChangePin} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="current-pin"
                      className="block text-[12px] font-semibold text-[#0f172a]"
                    >
                      Current PIN
                    </label>
                    <input
                      id="current-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="current-password"
                      value={currentPin}
                      onChange={(e) =>
                        setCurrentPin(
                          e.target.value.replace(/\D/g, "").slice(0, 6),
                        )
                      }
                      placeholder="••••"
                      required
                      className="mt-1 w-full rounded-[10px] border border-[#e1eaf6] bg-[#fcfdff] px-3 py-2 text-[14px] tracking-[0.2em] text-[#0f172a] focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-pin"
                      className="block text-[12px] font-semibold text-[#0f172a]"
                    >
                      New PIN
                    </label>
                    <input
                      id="new-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="new-password"
                      value={newPin}
                      onChange={(e) =>
                        setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="••••"
                      required
                      className="mt-1 w-full rounded-[10px] border border-[#e1eaf6] bg-[#fcfdff] px-3 py-2 text-[14px] tracking-[0.2em] text-[#0f172a] focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="confirm-new-pin"
                      className="block text-[12px] font-semibold text-[#0f172a]"
                    >
                      Confirm New PIN
                    </label>
                    <input
                      id="confirm-new-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="new-password"
                      value={confirmNewPin}
                      onChange={(e) =>
                        setConfirmNewPin(
                          e.target.value.replace(/\D/g, "").slice(0, 6),
                        )
                      }
                      placeholder="••••"
                      required
                      className="mt-1 w-full rounded-[10px] border border-[#e1eaf6] bg-[#fcfdff] px-3 py-2 text-[14px] tracking-[0.2em] text-[#0f172a] focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>
                </div>

                {pinNotice && (
                  <p
                    role="status"
                    className={`rounded-xl border px-3.5 py-2 text-[12.5px] ${
                      pinNotice.tone === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                  >
                    {pinNotice.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={pinBusy}
                  className="cursor-pointer rounded-[12px] border border-[#e1eaf6] bg-white px-4 py-2 text-[13px] font-semibold text-[#0f172a] transition-colors hover:border-[#3b82f6]/40 hover:bg-[#f6f9fd] focus-visible:outline-2 focus-visible:outline-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pinBusy ? "Updating…" : "Update Parent PIN"}
                </button>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
