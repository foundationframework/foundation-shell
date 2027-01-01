'use client';
// @ottili/foundation-shell — subpath "./shell/overlayOpen"
//
// The open state of a disclosure the shell owns, and the one way to change it.
//
// The foundation behaviour layer owns the toggle of every overlay that declares
// `data-ottili-controls`: its delegated click handler runs in the *capture* phase, before the
// component's own React handler. A component that toggled the overlay in its own handler
// would toggle it a second time — a panel that opens and closes again in the same click.
//
// Two facts make that avoidable:
//
// 1. The behaviour layer announces every change it makes (`onOverlayChange`). The component
//    subscribes and remembers that the layer acted, so its own handler knows that the overlay
//    has already been toggled and leaves it alone. The component is the fallback for a page
//    that has not attached the behaviour layer: there, nothing else toggles the overlay.
//
// 2. The state follows the DOM, read through a `MutationObserver` on the overlay's `hidden`
//    attribute, exactly as the design system's own `MenuButton` does. The DOM is the single
//    source of truth (ADR-0021), so a re-render can never re-open a panel the actor just
//    dismissed, and the component's own decision is taken from the DOM rather than from a
//    React state that may be one event behind.
//
// SSR-safe: the document is touched in an effect, never at import time. Named exports only.

import { useCallback, useEffect, useRef, useState } from 'react';
import { closeOverlay, onOverlayChange, openOverlay } from '@ottili/foundation-ui/behaviour';

/**
 * Reads the open state of an overlay and toggles it.
 *
 * @param overlayId the id of the overlay the trigger controls
 * @returns the open state and the function that toggles the overlay
 */
export function useOverlayOpen(
  overlayId: string,
): readonly [boolean, (anchor: Element) => void] {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  // True when the behaviour layer has toggled this overlay and the component's own handler
  // has not seen the change yet.
  const actedByBehaviourLayer = useRef(false);

  useEffect(() => {
    const overlay = document.getElementById(overlayId);
    if (overlay === null) return undefined;
    const sync = (): void => {
      const next = !overlay.hasAttribute('hidden');
      if (next === openRef.current) return;
      openRef.current = next;
      setOpen(next);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(overlay, { attributes: true, attributeFilter: ['hidden'] });
    return () => observer.disconnect();
  }, [overlayId]);

  useEffect(
    () =>
      onOverlayChange((changedId) => {
        if (changedId === overlayId) actedByBehaviourLayer.current = true;
      }),
    [overlayId],
  );

  const commit = useCallback(
    (nextOpen: boolean, anchor: Element): void => {
      openRef.current = nextOpen;
      setOpen(nextOpen);
      if (nextOpen) openOverlay(overlayId, anchor);
      else closeOverlay(overlayId);
      // The change this call caused is the component's own, not the behaviour layer's.
      actedByBehaviourLayer.current = false;
    },
    [overlayId],
  );

  const toggle = useCallback(
    (anchor: Element): void => {
      if (actedByBehaviourLayer.current) {
        // The behaviour layer already toggled the overlay for this event. Acting again would
        // close the panel it just opened.
        actedByBehaviourLayer.current = false;
        return;
      }
      commit(!openRef.current, anchor);
    },
    [commit],
  );

  return [open, toggle] as const;
}
