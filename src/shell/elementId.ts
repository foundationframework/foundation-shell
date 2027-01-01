'use client';
// @ottili/foundation-shell — subpath "./shell/elementId"
//
// The id a shell control generates when the product does not name it.
//
// The id has to be stable across the server render and the client hydration, and it has to be
// usable in a CSS selector: `aria-controls` and `aria-labelledby` point at it, and the
// conformance run addresses the elements it finds through it.
//
// A random id is stable inside one browser session but not across a hydration: the server
// renders one id, the browser renders another, and the control points at an element that does
// not exist — a disclosure whose trigger controls nothing. React's `useId` is stable across the
// hydration, and the sanitising keeps the characters a CSS identifier allows.
//
// SSR-safe: `useId` is safe to call while the tree renders on a server. Named exports only.

import { useId } from 'react';

/**
 * Builds the id of a shell control.
 *
 * @param prefix the name of the control, e.g. `shell-notifications`
 * @returns an id that is unique in the document and legal in a CSS selector
 */
export function useShellElementId(prefix: string): string {
  const reactId = useId();
  return `${prefix}-${reactId.replace(/[^A-Za-z0-9_-]/g, '')}`;
}
