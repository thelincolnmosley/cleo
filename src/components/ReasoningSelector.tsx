"use client";

import { CLEO_REASONING_MODES, getReasoningModeOption } from "@/lib/cleo-data";
import type { CleoReasoningMode } from "@/lib/cleo-types";
import { BoltIcon, ChevronDownIcon, LightbulbIcon } from "./Icons";
import { supportsNativePopover, useMenuPopover } from "./useMenuPopover";

interface ReasoningSelectorProps {
  value: CleoReasoningMode;
  onChange: (mode: CleoReasoningMode) => void;
}

function ReasoningModeIcon({
  mode,
  className = "h-3.5 w-3.5",
}: {
  mode: CleoReasoningMode;
  className?: string;
}) {
  switch (mode) {
    case "fast":
      return <BoltIcon className={className} />;
    case "thinking":
      return <LightbulbIcon className={className} />;
  }
}

const TRIGGER_TONE_CLASSES: Record<CleoReasoningMode, string> = {
  fast: "border-cleo-border bg-cleo-surface text-cleo-ink-secondary hover:bg-cleo-active/80",
  thinking:
    "border-cleo-blue/30 bg-cleo-tint text-cleo-blue-strong hover:bg-cleo-active",
};

export function ReasoningSelector({ value, onChange }: ReasoningSelectorProps) {
  const {
    triggerId,
    menuId,
    containerRef,
    triggerRef,
    popoverRef,
    groupRef,
    expanded,
    closeMenu,
    handleTriggerClick,
    handleTriggerKeyDown,
    triggerAttrs,
    focusgroupAttrs,
  } = useMenuPopover({ fallbackWidth: 268 });

  const selectedMode = getReasoningModeOption(value);

  const handleSelect = (mode: CleoReasoningMode) => {
    onChange(mode);
    closeMenu(true);
  };

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="menu"
        aria-expanded={expanded}
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        {...triggerAttrs}
        className={`inline-flex cursor-pointer touch-manipulation items-center gap-1 rounded-full border px-2 py-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cleo-blue aria-expanded:bg-cleo-active sm:gap-1.5 sm:px-2.5 ${TRIGGER_TONE_CLASSES[selectedMode.id]}`}
      >
        <span className="sr-only">Reasoning mode: </span>
        <ReasoningModeIcon
          mode={selectedMode.id}
          className="h-3.5 w-3.5 shrink-0"
        />
        <span className="font-display text-[12px] leading-5 font-bold whitespace-nowrap sm:text-[13px]">
          {selectedMode.label}
        </span>
        <ChevronDownIcon
          className={`h-2.5 w-2.5 opacity-75 transition-transform duration-150 ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Immediately after trigger so browsers add no implicit aria-details */}
      <div
        ref={popoverRef}
        id={menuId}
        popover="auto"
        className={`cleo-menu-popover min-w-[256px] max-w-[calc(100vw-1.5rem)] ${
          expanded && !supportsNativePopover()
            ? "absolute top-full left-0 z-30 mt-1.5 block"
            : ""
        }`}
      >
        <div
          ref={groupRef}
          aria-labelledby={triggerId}
          {...focusgroupAttrs}
          className="flex flex-col gap-0.5"
        >
          <div role="group" aria-label="Choose reasoning mode">
            {CLEO_REASONING_MODES.map((mode) => {
              const isSelected = mode.id === value;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => handleSelect(mode.id)}
                  className="w-full cursor-pointer rounded-[10px] px-2.5 py-2 text-left transition-colors hover:bg-cleo-active focus-visible:bg-cleo-active focus-visible:outline-none"
                >
                  <span className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 shrink-0 ${
                        isSelected ? "text-cleo-blue" : "text-cleo-muted"
                      }`}
                    >
                      <ReasoningModeIcon
                        mode={mode.id}
                        className="h-3.5 w-3.5"
                      />
                    </span>
                    <span className="flex flex-col">
                      <span className="font-display text-[13.5px] leading-4.5 font-bold text-cleo-ink">
                        {mode.label}
                      </span>
                      <span className="text-[11.5px] text-cleo-muted">
                        {mode.tagline}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
