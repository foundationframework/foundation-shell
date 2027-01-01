// Test support: a pseudo-locale (blueprint 25.9). Every catalogue string is wrapped in ⟦…⟧ and
// padded by about 30 %, so a string that is NOT wrapped in the rendered output was never in the
// catalogue — it is hard-coded — and an overflowing layout would show the padding.
import type { ReactElement, ReactNode } from 'react';
import { EN } from '@ottili/foundation-design/messages';
import { createTranslator } from '@ottili/foundation-core/i18n';
import { UiProvider, useUi } from '@ottili/foundation-ui';

export const OPEN = '⟦';
export const CLOSE = '⟧';

export function pseudoText(text: string): string {
  // {placeholders} stay intact; everything else is wrapped and padded
  const parts = text.split(/(\{[^}]+\})/);
  const plain = parts.filter((p) => !p.startsWith('{')).join('');
  return `${OPEN}${parts.join('')}${'~'.repeat(Math.ceil(plain.length * 0.3))}${CLOSE}`;
}

export function pseudoCatalogue(extra: Readonly<Record<string, string>> = {}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries({ ...(EN as Record<string, string>), ...extra })) out[k] = pseudoText(v);
  return out;
}

export function Pseudo(props: { readonly extra?: Readonly<Record<string, string>>; readonly children?: ReactNode }): ReactElement {
  const base = useUi();
  const translator = createTranslator(pseudoCatalogue(props.extra));
  const translate = (key: string, values?: Readonly<Record<string, string | number>>): string =>
    translator(key, values === undefined ? undefined : { values });
  return <UiProvider value={{ ...base, translate }}>{props.children}</UiProvider>;
}

/** Visible text nodes and accessible names of a rendered tree that are NOT pseudo-localised. */
export function hardCodedStrings(root: Element): string[] {
  const bad: string[] = [];
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
    const text = (n.textContent ?? '').trim();
    if (text !== '' && !text.startsWith(OPEN)) bad.push(`text: ${text}`);
  }
  for (const el of Array.from(root.querySelectorAll('[aria-label],[title],[placeholder]'))) {
    for (const attr of ['aria-label', 'title', 'placeholder']) {
      const v = el.getAttribute(attr);
      if (v !== null && v.trim() !== '' && !v.startsWith(OPEN)) bad.push(`${attr}: ${v}`);
    }
  }
  return bad;
}
