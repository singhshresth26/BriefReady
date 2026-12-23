"use client";

import { useRef, useLayoutEffect, type ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";

type ModalProps = {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
  close: () => void;
  drawer?: boolean;
  wide?: boolean;
  destructive?: boolean;
  busy?: boolean;
};

export default function Modal({
  title,
  icon: Icon,
  children,
  close,
  drawer,
  wide,
  destructive,
  busy,
}: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    const previous = document.activeElement;
    el.showModal();
    el.querySelector<HTMLElement>("input:not([disabled]), textarea:not([disabled])")?.focus({
      preventScroll: true,
    });
    return () => {
      el.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={drawer ? "drawer" : undefined}
      data-wide={wide}
      data-destructive={destructive}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-surface">
        <header className="modal-heading">
          <span>
            <Icon size={19} aria-hidden />
          </span>
          <h2>{title}</h2>
          <button type="button" disabled={busy} aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </dialog>
  );
}
