'use client';

import { useEffect, useRef, type ReactNode } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  preventClose?: boolean;
  variant?: 'modal' | 'drawer';
  ariaLabel?: string;
  ariaLabelledBy?: string;
  panelClassName?: string;
  children: ReactNode;
}

/**
 * Accessible WCAG 2.2 AA dialog/drawer primitive (A11Y-C-1):
 * - Captures trigger element and restores focus on close
 * - Moves initial focus inside the dialog
 * - Traps Tab / Shift+Tab within focusable elements
 * - Closes on Escape and backdrop click unless preventClose is true
 */
export function ModalDialog({
  open,
  onClose,
  preventClose = false,
  variant = 'modal',
  ariaLabel,
  ariaLabelledBy,
  panelClassName,
  children,
}: ModalDialogProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const preventCloseRef = useRef(preventClose);

  useEffect(() => {
    onCloseRef.current = onClose;
    preventCloseRef.current = preventClose;
  }, [onClose, preventClose]);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = panelRef.current;
    if (panel) {
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      const firstTarget = focusables[0] ?? panel;
      firstTarget.focus();
    }

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (!preventCloseRef.current) {
          ev.preventDefault();
          onCloseRef.current();
        }
        return;
      }

      if (ev.key !== 'Tab' || !panelRef.current) return;

      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusables.length === 0) {
        ev.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = document.activeElement;

      if (ev.shiftKey) {
        if (active === first || !panelRef.current.contains(active)) {
          ev.preventDefault();
          last.focus();
        }
      } else if (active === last || !panelRef.current.contains(active)) {
        ev.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  if (variant === 'drawer') {
    return (
      <div className="no-print">
        <div
          className="app-drawer-backdrop"
          aria-hidden="true"
          onClick={() => {
            if (!preventClose) onClose();
          }}
        />
        <div
          ref={panelRef}
          className={panelClassName ?? 'app-drawer'}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          tabIndex={-1}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(ev) => {
        if (ev.target === ev.currentTarget && !preventClose) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        className={panelClassName ?? 'modal-panel stack'}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}
