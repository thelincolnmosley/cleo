"use client";

interface ThinkingBlockProps {
  thinking: string;
  isStreaming?: boolean;
}

export function ThinkingBlock({
  thinking,
  isStreaming = false,
}: ThinkingBlockProps) {
  return (
    <details className="cleo-thinking mb-2.5 rounded-xl border border-cleo-border bg-cleo-sidebar/70 text-[13px]">
      <summary className="cleo-thinking-summary rounded-xl px-3 py-2 text-[12.5px] font-semibold text-cleo-muted transition-colors hover:text-cleo-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cleo-blue">
        <span>{isStreaming ? "Cleo is thinking…" : "Cleo's thinking"}</span>
      </summary>
      <div className="cleo-thinking-body border-t border-cleo-border/70 px-3 py-2.5">
        <p className="border-l-2 border-cleo-blue/30 pl-3 text-[12.5px] leading-relaxed whitespace-pre-wrap text-cleo-muted">
          {thinking}
        </p>
      </div>
    </details>
  );
}
