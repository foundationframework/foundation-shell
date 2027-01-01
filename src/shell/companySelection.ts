'use client';
// @ottili/foundation-shell — subpath "./shell/companySelection"
//
// The pure selection model of the company switcher (PLT-W1-62). The switcher itself
// (`src/switchers.tsx`) owns the *rendering*; the rules of which company the actor may enter,
// which one is active and what a pick means live here so they can be unit-tested in node and
// read by the browser conformance run without a second implementation.
//
// The model is deliberately tenant-blind: it never sees data, only the membership the gateway
// bootstrap already resolved. A company the actor is not a member of is *not* a candidate — it
// is listed, announced as unavailable and refused (ch. 12: the platform never becomes a second
// authority over a company).

export interface CompanyCandidate {
  readonly company_id: string;
  readonly display_name: string;
  readonly slug: string;
}

export interface CompanyOption extends CompanyCandidate {
  /** True when the actor may switch into this company. */
  readonly selectable: boolean;
  /** The reason the company cannot be entered, announced through `aria-describedby`. */
  readonly unavailableReason?: string;
}

export interface CompanySelection {
  /** The company the shell is currently bound to. */
  readonly current: CompanyOption;
  /** Every company the switcher lists, in the order the bootstrap resolved them. */
  readonly options: readonly CompanyOption[];
  /** The ids the actor may switch into. */
  readonly selectableIds: readonly string[];
  /** True when the current company is not in the list — a bootstrap that disagrees with the shell. */
  readonly currentIsUnknown: boolean;
}

export type CompanyPickOutcome = 'switched' | 'blocked' | 'unknown-company';

export interface CompanyPick {
  readonly outcome: CompanyPickOutcome;
  readonly option?: CompanyOption;
}

/**
 * The English development default of the reason a company cannot be entered.
 *
 * The reason is announced through `aria-describedby`, so it is a user-facing string. A product
 * passes the translated sentence; this default is the fallback for the case where the catalogue
 * has no entry for it yet.
 */
const DEFAULT_UNAVAILABLE_REASON = 'You are not a member of this company.';

/**
 * Builds the selection model.
 *
 * `unavailableCompanyIds` are the companies the actor can see but not enter (suspended, a
 * pending invitation, a company whose membership has not been granted yet). They stay in the
 * list — a hidden company is indistinguishable from a company that does not exist — but they
 * are refused.
 *
 * @param companies the companies the bootstrap resolved, in order
 * @param currentCompanyId the company the shell is bound to
 * @param unavailableCompanyIds the companies the actor may not enter
 * @param unavailableReason the sentence announced for a company that may not be entered
 */
export function resolveCompanySelection(
  companies: readonly CompanyCandidate[],
  currentCompanyId: string,
  unavailableCompanyIds: readonly string[] = [],
  unavailableReason: string = DEFAULT_UNAVAILABLE_REASON,
): CompanySelection {
  const unavailable = new Set(unavailableCompanyIds);
  const options: CompanyOption[] = companies.map((company) => {
    const blocked = unavailable.has(company.company_id);
    return {
      ...company,
      selectable: !blocked,
      ...(blocked ? { unavailableReason } : {}),
    };
  });
  const current = options.find((option) => option.company_id === currentCompanyId);
  return {
    current: current ?? {
      company_id: currentCompanyId,
      display_name: currentCompanyId,
      slug: currentCompanyId,
      selectable: false,
      unavailableReason,
    },
    options,
    selectableIds: options.filter((option) => option.selectable).map((option) => option.company_id),
    currentIsUnknown: current === undefined,
  };
}

/**
 * Applies a pick. A company the actor is not a member of is refused — the selection model is
 * the last line of defence behind the switcher's own guard, so a caller that forgets to check
 * still cannot switch into a foreign company.
 */
export function pickCompany(selection: CompanySelection, companyId: string): CompanyPick {
  const option = selection.options.find((candidate) => candidate.company_id === companyId);
  if (option === undefined) return { outcome: 'unknown-company' };
  if (!option.selectable) return { outcome: 'blocked', option };
  return { outcome: 'switched', option };
}

/**
 * The product capabilities of a company, as the shell consumes them. The gateway bootstrap
 * resolves them per company; the shell only reads them. A capability the company does not
 * carry is absent from the map, never `false` — a missing capability and a denied one are
 * different facts and the UI must not conflate them.
 */
export type CapabilityMap = Readonly<Record<string, boolean>>;

/**
 * Intersects the capabilities of two companies: the shell keeps a capability while *every*
 * company that can be selected carries it, so switching to a company that lacks a capability
 * cannot leave a control behind that the new company does not grant.
 */
export function intersectCapabilities(
  capabilityMaps: readonly CapabilityMap[],
): CapabilityMap {
  if (capabilityMaps.length === 0) return {};
  const [first, ...rest] = capabilityMaps;
  if (first === undefined) return {};
  const merged: Record<string, boolean> = {};
  for (const key of Object.keys(first)) {
    merged[key] = rest.every((map) => map[key] === true);
  }
  return merged;
}
