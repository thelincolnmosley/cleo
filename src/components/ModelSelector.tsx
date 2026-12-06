"use client";

import { CLEO_MODELS } from "@/lib/cleo-data";
import type { CleoModelId } from "@/lib/cleo-types";
import { ChevronDownIcon } from "./Icons";
import { supportsNativePopover, useMenuPopover } from "./useMenuPopover";

interface ModelSelectorProps {
  value: CleoModelId;
  onChange: (modelId: CleoModelId) => void;
}

export function ModelSelector({ value, onChange }: ModelSelectorProps) {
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
  } = useMenuPopover({ fallbackWidth: 260 });

  const selectedModel =
    CLEO_MODELS.find((model) => model.id === value) ?? CLEO_MODELS[0];

  const handleSelect = (modelId: CleoModelId) => {
    onChange(modelId);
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
        className="inline-flex cursor-pointer touch-manipulation items-center gap-1.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-cleo-active/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cleo-blue aria-expanded:bg-cleo-active sm:gap-2 sm:px-2.5"
      >
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full bg-cleo-blue"
          aria-hidden="true"
        />
        <span className="font-display text-[14px] leading-5 font-bold whitespace-nowrap text-cleo-ink sm:text-[15px]">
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
        className={`cleo-menu-popover min-w-[248px] max-w-[calc(100vw-1.5rem)] ${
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
