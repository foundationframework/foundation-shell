// @ottili/foundation-shell — subpath "./shell/labels"
//
// The one way the shell resolves a piece of copy.
//
// The order is the one the contract names (docs/shell/CONTRACT.md §1): the product's `labels`
// prop wins, the catalogue comes next, and the English default is the last resort — the
// development default for the case where the catalogue has no entry for the key yet.
//
// The catalogue is asked through `translate`, and `translate` answers a key it does not know with
// the key itself. A raw key in an `aria-label` is read out by a screen reader, so "the catalogue
// did not answer" has to be detected here — otherwise the fallback is never reached and the DOM
// carries `foundation.navigation.account_menu` where a name belongs.
//
// SSR-safe: pure, no React, no browser API, no module-load side effect. Named exports only.

/** The translation function of the design system (`useUi().translate`). */
export type ShellTranslate = (key: string) => string;

/**
 * Resolves one label.
 *
 * The product's own string wins; a catalogue entry comes next; the English default closes the
 * list. A catalogue that answers with the key itself has no entry, so the default is used
 * instead of the key — a raw key is a defect, a readable default is a development convenience.
 *
 * @param override the product's own string, or `undefined` when the product supplied none
 * @param key the catalogue key
 * @param translate the catalogue
 * @param fallback the English development default
 * @returns the string the component renders
 */
export function resolveLabel(
  override: string | undefined,
  key: string,
  translate: ShellTranslate,
  fallback: string,
): string {
  if (override !== undefined) return override;
  const translated = translate(key);
  if (translated.length > 0 && translated !== key) return translated;
  return fallback;
}
