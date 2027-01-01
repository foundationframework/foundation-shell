// @ottili/foundation-shell — navigation/page-frame-model
//
// The pure decisions behind `PageFrame`: which page template a page type uses, which skeleton
// stands in for it while it loads, and whether the shell frames the page at all. No React.

import type { PageFrameKind, PageType } from './page-contribution.js';

/** The variants of `ShellPageTemplate` (`../shell/ShellPageTemplate.tsx`). */
export type PageTemplateVariant = 'list' | 'detail' | 'form' | 'dashboard' | 'settings' | 'blank';

/**
 * Page type to template. Every page keeps exactly one `h1`, so `embed` does not use `blank`
 * (which has no heading): a page that hosts foreign content still has a title for a screen reader.
 */
export const TEMPLATE_BY_PAGE_TYPE: Readonly<Record<PageType, PageTemplateVariant>> = Object.freeze({
  dashboard: 'dashboard',
  list: 'list',
  detail: 'detail',
  wizard: 'form',
  settings: 'settings',
  inbox: 'list',
  report: 'dashboard',
  embed: 'detail',
});

export function templateFor(pageType: PageType): PageTemplateVariant {
  return TEMPLATE_BY_PAGE_TYPE[pageType];
}

export interface SkeletonShape {
  readonly variant: 'text' | 'card' | 'chart' | 'row';
  readonly lines: number;
}

/** The shape of the placeholder: the same box the content will occupy, so nothing jumps on arrival. */
export function skeletonFor(pageType: PageType): SkeletonShape {
  switch (pageType) {
    case 'list':
    case 'inbox':
      return { variant: 'row', lines: 8 };
    case 'dashboard':
      return { variant: 'card', lines: 4 };
    case 'report':
      return { variant: 'chart', lines: 2 };
    case 'detail':
    case 'embed':
      return { variant: 'text', lines: 6 };
    case 'settings':
    case 'wizard':
      return { variant: 'text', lines: 5 };
  }
}

/** A `custom` frame owns its own chrome and states; the shell hands it the page unwrapped. */
export function isFramedByShell(frame: PageFrameKind): boolean {
  return frame === 'standard';
}
