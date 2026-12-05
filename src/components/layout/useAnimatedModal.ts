import {
  useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent,
  type PointerEvent, type SyntheticEvent,
} from 'react';
import { prefersReducedMotion, subscribeToMotionPreference } from '../../utils/motion';

type ModalPhase = 'closed' | 'entering' | 'open' | 'closing';

export function useAnimatedModal(open: boolean, onClose: () => void) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const startedOnBackdrop = useRef(false);
  const [phase, setPhase] = useState<ModalPhase>('closed');

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const panel = panelRef.current;
    if (!dialog || !panel) return;

    let enterFrame = 0;
    let settleFrame = 0;
    let exitTimer = 0;
    const clearSchedule = () => {
      window.cancelAnimationFrame(enterFrame);
      window.cancelAnimationFrame(settleFrame);
      window.clearTimeout(exitTimer);
    };
    const finish = () => {
      clearSchedule();
      if (open) {
        setPhase('open');
      } else {
        dialog.close();
        setPhase('closed');
      }
    };
    const onMotionChange = () => {
      if (prefersReducedMotion()) finish();
    };
    const unsubscribe = subscribeToMotionPreference(onMotionChange);
    startedOnBackdrop.current = false;

    if (open) {
      const wasVisible = dialog.open;
      panel.inert = false;
      if (!wasVisible) dialog.showModal();
      panel.querySelector<HTMLElement>('[data-modal-initial-focus]')?.focus({ preventScroll: true });
      if (wasVisible || prefersReducedMotion()) {
        finish();
      } else {
        setPhase('entering');
        enterFrame = window.requestAnimationFrame(() => {
          settleFrame = window.requestAnimationFrame(finish);
        });
      }
    } else if (dialog.open && !prefersReducedMotion()) {
      panel.inert = true;
      setPhase('closing');
      exitTimer = window.setTimeout(finish, 180);
    } else {
      finish();
    }

    return () => {
      clearSchedule();
      unsubscribe();
    };
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (open) onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
      'button, input, select, textarea, a[href], [tabindex]'
    )).filter((element) => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length);
    const edge = event.shiftKey ? stops[0] : stops.at(-1);
    if (!open || !edge || document.activeElement === edge) {
      event.preventDefault();
      if (open) (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
    }
  };

  return {
    rendered: open || phase !== 'closed',
    panelRef,
    dialogProps: {
      ref: dialogRef,
      'data-state': phase,
      onCancel: (event: SyntheticEvent<HTMLDialogElement>) => {
        event.preventDefault();
        if (open) onClose();
      },
      onPointerDown: (event: PointerEvent<HTMLDialogElement>) => {
        startedOnBackdrop.current = event.target === event.currentTarget;
      },
      onClick: (event: MouseEvent<HTMLDialogElement>) => {
        if (open && startedOnBackdrop.current && event.target === event.currentTarget) onClose();
        startedOnBackdrop.current = false;
      },
      onKeyDown,
    },
  };
}
