// PLT-W1-62 — unit coverage for the company-switcher selection model.
//
// The model is tenant-blind: it decides which company the actor may enter from the membership
// the gateway bootstrap resolved. The browser conformance run proves the switcher renders the
// model; this file proves the rules the model enforces.

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  intersectCapabilities,
  pickCompany,
  resolveCompanySelection,
} from '../../src/shell/companySelection.ts';

const COMPANIES = [
  { company_id: 'co_a', display_name: 'Alpha GmbH', slug: 'alpha' },
  { company_id: 'co_b', display_name: 'Beta GmbH', slug: 'beta' },
  { company_id: 'co_c', display_name: 'Gamma GmbH', slug: 'gamma' },
];

test('the current company is the active one', () => {
  const selection = resolveCompanySelection(COMPANIES, 'co_b');
  assert.equal(selection.current.company_id, 'co_b');
  assert.equal(selection.currentIsUnknown, false);
});

test('every company stays in the list, the unavailable ones included', () => {
  const selection = resolveCompanySelection(COMPANIES, 'co_a', ['co_c']);
  assert.equal(selection.options.length, 3);
  assert.equal(selection.options[2].selectable, false);
  assert.ok(selection.options[2].unavailableReason);
});

test('an unavailable company is not selectable and is not in the selectable ids', () => {
  const selection = resolveCompanySelection(COMPANIES, 'co_a', ['co_c']);
  assert.deepEqual(selection.selectableIds, ['co_a', 'co_b']);
});

test('a company the actor is not a member of cannot be picked', () => {
  const selection = resolveCompanySelection(COMPANIES, 'co_a', ['co_c']);
  const pick = pickCompany(selection, 'co_c');
  assert.equal(pick.outcome, 'blocked');
  assert.equal(pick.option.company_id, 'co_c');
});

test('a member company is picked', () => {
  const selection = resolveCompanySelection(COMPANIES, 'co_a');
  const pick = pickCompany(selection, 'co_b');
  assert.equal(pick.outcome, 'switched');
  assert.equal(pick.option.display_name, 'Beta GmbH');
});

test('a pick of an unknown company is refused', () => {
  const selection = resolveCompanySelection(COMPANIES, 'co_a');
  assert.equal(pickCompany(selection, 'co_zzz').outcome, 'unknown-company');
});

test('a bootstrap that does not know the current company is reported, not hidden', () => {
  const selection = resolveCompanySelection(COMPANIES, 'co_zzz');
  assert.equal(selection.currentIsUnknown, true);
  assert.equal(selection.current.company_id, 'co_zzz');
  assert.equal(selection.current.selectable, false);
});

test('the reason a company cannot be entered is the one the product supplies', () => {
  // The reason is announced through `aria-describedby`, so it is a user-facing string and the
  // product supplies the translated sentence.
  const selection = resolveCompanySelection(COMPANIES, 'co_a', ['co_c'], 'This company is closed to you.');
  assert.equal(selection.options[2].unavailableReason, 'This company is closed to you.');
});

test('without a reason of its own the model carries the English development default', () => {
  const selection = resolveCompanySelection(COMPANIES, 'co_a', ['co_c']);
  assert.equal(selection.options[2].unavailableReason, 'You are not a member of this company.');
});

test('capabilities are intersected: a capability every company carries survives', () => {
  const merged = intersectCapabilities([
    { hq: true, ld3: true },
    { hq: true, ld3: false },
  ]);
  assert.deepEqual(merged, { hq: true, ld3: false });
});

test('the intersection of no capability map is empty', () => {
  assert.deepEqual(intersectCapabilities([]), {});
});
