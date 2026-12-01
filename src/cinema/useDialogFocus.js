import { useEffect, useRef } from 'react';

const dialogStack = [];
let savedOverflow = '';
let savedPaddingRight = '';
const focusSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/** Focus and scroll ownership stay correct when playback opens over details. */
export default function useDialogFocus(dialogRef, onClose, active = true) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!active || !dialog) return undefined;
    const token = Symbol('cinema-dialog');
    const previousFocus = document.activeElement;
    const previousMain = previousFocus?.closest?.('main');
    if (dialogStack.length === 0) {
      savedOverflow = document.body.style.overflow;
      savedPaddingRight = document.body.style.paddingRight;
      const gap = window.innerWidth - document.documentElement.clientWidth;
      if (gap > 0) document.body.style.paddingRight = `${parseFloat(getComputedStyle(document.body).paddingRight) + gap}px`;
      document.body.style.overflow = 'hidden';
    }
    dialogStack.push(token);

    const available = () => [...dialog.querySelectorAll(focusSelector)]
      .filter((element) => element.getClientRects().length > 0 && element.getAttribute('aria-hidden') !== 'true');
    const focusFirst = () => (dialog.querySelector('[data-dialog-initial]') || available()[0] || dialog).focus({ preventScroll: true });
    focusFirst();

    const onKeyDown = (event) => {
      if (dialogStack.at(-1) !== token) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current?.();
      }
      if (event.key !== 'Tab') return;
      const targets = available();
      if (!targets.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = targets[0];
      const last = targets[targets.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    const onFocusIn = (event) => {
      if (dialogStack.at(-1) === token && !dialog.contains(event.target)) focusFirst();
    };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn);

    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn);
      const wasTop = dialogStack.at(-1) === token;
      const index = dialogStack.indexOf(token);
      if (index !== -1) dialogStack.splice(index, 1);
      if (!dialogStack.length) {
        document.body.style.overflow = savedOverflow;
        document.body.style.paddingRight = savedPaddingRight;
      }
      if (wasTop && previousFocus?.isConnected && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      } else if (wasTop) {
        // Removing a saved film can remove the card that opened this dialog.
        // Return to its collection instead of leaving focus on a detached node.
        const fallback = previousMain?.isConnected ? previousMain : document.querySelector('main');
        if (fallback) {
          const tabIndex = fallback.getAttribute('tabindex');
          fallback.setAttribute('tabindex', '-1');
          fallback.focus({ preventScroll: true });
          if (tabIndex === null) fallback.removeAttribute('tabindex');
          else fallback.setAttribute('tabindex', tabIndex);
        }
      }
    };
  }, [active, dialogRef]);
}
