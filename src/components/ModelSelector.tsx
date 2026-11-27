"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CLEO_MODELS } from "@/lib/cleo-data";
import type { CleoModelId } from "@/lib/cleo-types";
import { ChevronDownIcon } from "./Icons";

interface ModelSelectorProps {
  value: CleoModelId;
  onChange: (modelId: CleoModelId) => void;
}

function supportsNativePopover(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof HTMLElement !== "undefined" &&
    Object.hasOwn(HTMLElement.prototype, "popover")
  );
}

export function ModelSelector({ value, onChange }: ModelSelectorProps) {
  const triggerId = useId();
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const enterOnOpenRef = useRef(false);
  const [expanded, setExpanded] = useState(false);

  const selectedModel =
    CLEO_MODELS.find((model) => model.id === value) ?? CLEO_MODELS[0];

  const closeMenu = useCallback((restoreFocus: boolean) => {
    const popoverEl = popoverRef.current;
    if (popoverEl && supportsNativePopover()) {
      try {
        if (popoverEl.matches(":popover-open")) {
          popoverEl.hidePopover();
        }
      } catch {
        setExpanded(false);
      }
    } else {
      setExpanded(false);
    }
    if (restoreFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    const popoverEl = popoverRef.current;
    const triggerEl = triggerRef.current;
    const groupEl = groupRef.current;
    if (!popoverEl || !triggerEl || !groupEl) return;

    const hasFocusGroup =
      typeof HTMLElement !== "undefined" &&
      "focusGroup" in HTMLElement.prototype;

    if (!hasFocusGroup) {
      groupEl.setAttribute("role", "menu");
    }

    const positionFallback = () => {
      const supportsAnchor =
        typeof CSS !== "undefined" &&
        typeof CSS.supports === "function" &&
        CSS.supports("position-area", "block-end");
      if (supportsAnchor) return;

      const rect = triggerEl.getBoundingClientRect();
      const top = Math.min(rect.bottom + 6, window.innerHeight - 160);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - 260));
      popoverEl.style.top = `${top}px`;
      popoverEl.style.left = `${left}px`;
    };

    const handleToggle = (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      const isOpen = toggleEvent.newState === "open";
      setExpanded(isOpen);

      if (isOpen) {
        positionFallback();
        if (enterOnOpenRef.current) {
          enterOnOpenRef.current = false;
          const firstItem = groupEl.querySelector<HTMLButtonElement>("button");
          firstItem?.focus({ preventScroll: true });
        }
      }
    };

    const handleGroupKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
        return;
      }

      if (event.key === "Tab") {
        closeMenu(false);
        return;
      }

      if (
        !hasFocusGroup &&
        ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
      ) {
        const items = Array.from(
          groupEl.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
        );
        const current = items.indexOf(
          document.activeElement as HTMLButtonElement,
        );
        if (items.length === 0) return;

        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : ((current < 0 ? 0 : current) +
                  (event.key === "ArrowUp" ? -1 : 1) +
                  items.length) %
                items.length;

        event.preventDefault();
        items[next]?.focus({ preventScroll: true });
      }
    };

    popoverEl.addEventListener("toggle", handleToggle);
    groupEl.addEventListener("keydown", handleGroupKeyDown);

    return () => {
      popoverEl.removeEventListener("toggle", handleToggle);
      groupEl.removeEventListener("keydown", handleGroupKeyDown);
    };
  }, [closeMenu]);

  const handleTriggerClick = () => {
    const supportsInvoker =
      typeof HTMLButtonElement !== "undefined" &&
      "commandForElement" in HTMLButtonElement.prototype;

    if (supportsInvoker && supportsNativePopover()) {
      return;
    }

    const popoverEl = popoverRef.current;
    if (popoverEl && supportsNativePopover()) {
      try {
        popoverEl.togglePopover();
        return;
      } catch {
        // Fall through to state-controlled fallback for environments like jsdom
      }
    }

    setExpanded((prev) => !prev);
  };

  const handleTriggerKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      enterOnOpenRef.current = true;
      if (!expanded) {
        triggerRef.current?.click();
      } else {
        const firstItem =
          groupRef.current?.querySelector<HTMLButtonElement>("button");
        firstItem?.focus({ preventScroll: true });
      }
    } else if (event.key === "Enter" || event.key === " ") {
      enterOnOpenRef.current = true;
    }
  };

  const handleSelect = (modelId: CleoModelId) => {
    onChange(modelId);
    closeMenu(true);
  };

  // Extra attributes for Invoker Commands & Focusgroup (progressive enhancement)
  const triggerAttrs = {
    commandfor: menuId,
    command: "toggle-popover",
  } as Record<string, string>;

  const focusgroupAttrs = {
    focusgroup: "menu nomemory",
  } as Record<string, string>;

  return (
    <div className="relative inline-flex items-center">
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="menu"
        aria-expanded={expanded}
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        {...triggerAttrs}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-cleo-active/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cleo-blue aria-expanded:bg-cleo-active"
      >
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full bg-cleo-blue"
          aria-hidden="true"
        />
        <span className="font-display text-[15px] leading-5 font-bold text-cleo-ink">
          {selectedModel.label}
        </span>
        <ChevronDownIcon
          className={`h-2.5 w-2.5 text-cleo-muted transition-transform duration-150 ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Immediately after trigger so browsers add no implicit aria-details */}
      <div
        ref={popoverRef}
        id={menuId}
        popover="auto"
        className={`cleo-menu-popover min-w-[248px] ${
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
          <div role="group" aria-label="Choose Cleo mode">
            {CLEO_MODELS.map((model) => {
              const isSelected = model.id === value;
              return (
                <button
                  key={model.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => handleSelect(model.id)}
                  className="w-full cursor-pointer rounded-[10px] px-2.5 py-2 text-left transition-colors hover:bg-cleo-active focus-visible:bg-cleo-active focus-visible:outline-none"
                >
                  <span className="flex flex-col">
                    <span className="font-display text-[13.5px] font-bold text-cleo-ink">
                      {model.label}
                    </span>
                    <span className="text-[11.5px] text-cleo-muted">
                      {model.tagline}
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
