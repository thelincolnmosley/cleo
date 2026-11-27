"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

export function supportsNativePopover(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof HTMLElement !== "undefined" &&
    Object.hasOwn(HTMLElement.prototype, "popover")
  );
}

interface UseMenuPopoverOptions {
  fallbackWidth?: number;
}

export function useMenuPopover({
  fallbackWidth = 260,
}: UseMenuPopoverOptions = {}) {
  const triggerId = useId();
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const enterOnOpenRef = useRef(false);
  const [expanded, setExpanded] = useState(false);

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
      const top = Math.min(rect.bottom + 6, window.innerHeight - 180);
      const left = Math.max(
        8,
        Math.min(rect.left, window.innerWidth - fallbackWidth),
      );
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
  }, [closeMenu, fallbackWidth]);

  // Light-dismiss fallback for environments without native popover="auto"
  useEffect(() => {
    if (!expanded || supportsNativePopover()) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        closeMenu(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [expanded, closeMenu]);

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

    setExpanded((prev) => {
      const nextOpen = !prev;
      if (nextOpen && enterOnOpenRef.current) {
        enterOnOpenRef.current = false;
        queueMicrotask(() => {
          const firstItem =
            groupRef.current?.querySelector<HTMLButtonElement>("button");
          firstItem?.focus({ preventScroll: true });
        });
      }
      return nextOpen;
    });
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

  // Extra attributes for Invoker Commands & Focusgroup (progressive enhancement)
  const triggerAttrs = {
    commandfor: menuId,
    command: "toggle-popover",
  } as Record<string, string>;

  const focusgroupAttrs = {
    focusgroup: "menu nomemory",
  } as Record<string, string>;

  return {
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
  };
}
