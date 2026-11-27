"use client";

import { useCallback, useEffect, useId, useRef } from "react";
import type { ChatThread } from "@/lib/cleo-types";
import { TrashIcon } from "./Icons";

interface DeleteChatDialogProps {
  thread: ChatThread | null;
  onConfirm: (threadId: string) => void;
  onClose: () => void;
}

let supportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    typeof window === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  const initialDisplay = getComputedStyle(probe).display;
  void initialDisplay;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.CSS?.supports?.("overlay", "auto")) &&
    canTransitionDisplay()
  );
}

export function DeleteChatDialog({
  thread,
  onConfirm,
  onClose,
}: DeleteChatDialogProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const pendingActionRef = useRef<string>("");
  const latestThreadRef = useRef<ChatThread | null>(thread);
  const onConfirmRef = useRef(onConfirm);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    latestThreadRef.current = thread;
  }, [thread]);

  useEffect(() => {
    onConfirmRef.current = onConfirm;
    onCloseRef.current = onClose;
  }, [onConfirm, onClose]);

  const closeDialog = useCallback(async (returnValue: string) => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const isOpen = dialog.open || dialog.hasAttribute("open");
    if (!isOpen || dialog.hasAttribute("data-closing")) return;

    if (typeof dialog.close !== "function") {
      dialog.returnValue = returnValue;
      dialog.removeAttribute("open");
      dialog.dispatchEvent(new Event("close"));
      return;
    }

    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const animations =
        typeof dialog.getAnimations === "function"
          ? dialog.getAnimations({ subtree: true })
          : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => setTimeout(resolve, 400)),
        ]);
      }
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }

    dialog.close(returnValue);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const outcome = dialog.returnValue;
      dialog.returnValue = "";
      pendingActionRef.current = "";

      if (outcome === "delete" && latestThreadRef.current) {
        onConfirmRef.current(latestThreadRef.current.id);
      }
      onCloseRef.current();
    };

    const handleCancel = (event: Event) => {
      if (typeof dialog.close === "function" && !supportsTopLayerExit()) {
        event.preventDefault();
        void closeDialog("");
      }
    };

    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("cancel", handleCancel);

    let cleanupPointerListeners: (() => void) | undefined;
    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const handlePointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const handlePointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          void closeDialog("");
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", handlePointerDown);
      dialog.addEventListener("pointerup", handlePointerUp);
      cleanupPointerListeners = () => {
        dialog.removeEventListener("pointerdown", handlePointerDown);
        dialog.removeEventListener("pointerup", handlePointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("cancel", handleCancel);
      cleanupPointerListeners?.();
    };
  }, [closeDialog]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !thread) return;

    cancelButtonRef.current?.setAttribute("autofocus", "");
    dialog.returnValue = "";
    pendingActionRef.current = "";

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      dialog.setAttribute("open", "");
      cancelButtonRef.current?.focus();
    }
  }, [thread]);

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const nativeEvent = event.nativeEvent as SubmitEvent;
    const submitter = nativeEvent.submitter as HTMLButtonElement | null;
    const returnValue = submitter?.value || pendingActionRef.current;

    if (typeof dialog.close !== "function" || !supportsTopLayerExit()) {
      event.preventDefault();
      void closeDialog(returnValue);
    }
  };

  const closedByAttrs = { closedby: "any" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      {...closedByAttrs}
      className="cleo-dialog m-auto w-[calc(100%-2rem)] max-w-[400px] rounded-[20px] border border-cleo-border bg-cleo-surface-elevated p-6 text-left text-cleo-ink shadow-[0_20px_48px_-16px_var(--cleo-shadow)]"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cleo-danger-bg text-cleo-danger">
        <TrashIcon className="h-5 w-5" />
      </div>

      <h1
        id={titleId}
        className="mt-4 font-display text-[18px] font-bold text-cleo-ink"
      >
        Delete this chat?
      </h1>
      <p
        id={descId}
        className="mt-1.5 text-[13.5px] leading-relaxed text-cleo-muted"
      >
        Are you sure you want to delete{" "}
        <span className="font-semibold text-cleo-ink">
          &ldquo;{thread?.title ?? ""}&rdquo;
        </span>
        ? You won&apos;t be able to get it back.
      </p>

      <form
        method="dialog"
        onSubmit={handleFormSubmit}
        className="mt-5 flex items-center justify-end gap-2.5"
      >
        <button
          ref={cancelButtonRef}
          type="submit"
          value="cancel"
          onClick={() => {
            pendingActionRef.current = "cancel";
          }}
          className="cursor-pointer rounded-[12px] border border-cleo-border bg-cleo-surface px-4 py-2 text-[13px] font-semibold text-cleo-ink transition-colors hover:border-cleo-blue/40 hover:bg-cleo-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cleo-blue"
        >
          Keep chat
        </button>
        <button
          type="submit"
          value="delete"
          onClick={() => {
            pendingActionRef.current = "delete";
          }}
          className="cursor-pointer rounded-[12px] bg-rose-600 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
        >
          Delete chat
        </button>
      </form>
    </dialog>
  );
}
