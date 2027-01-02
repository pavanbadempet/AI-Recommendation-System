import React from "react";
import { AuthPage } from "../AuthPage";

export function AuthModal({
  onLogin,
  onClose,
}: {
  onLogin: (tok: string, user: string) => void;
  onClose: () => void;
}) {
  const overlayRef = React.useRef<HTMLDivElement>(null);

  // Move focus into the modal on mount; restore on unmount
  React.useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const firstFocusable = overlayRef.current?.querySelector<HTMLElement>(
      'button, input, [href], select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    firstFocusable?.focus();
    return () => { previousFocus?.focus(); };
  }, []);

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key !== "Tab") return;
    const modal = overlayRef.current;
    if (!modal) return;
    const focusable = Array.from(
      modal.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={overlayRef}
      className="auth-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to your account"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <AuthPage onLogin={(tok, user) => { onLogin(tok, user); }} onClose={onClose} />
    </div>
  );
}
