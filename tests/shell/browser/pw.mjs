// PLT-W1-62 — the Playwright entry the browser specs import.
//
// `@playwright/test` is a dependency of `apps/ottili-foundation-web`, not of the shell package,
// so it is not resolvable as a bare specifier from the package's own tree. The installed
// package is resolved from the pnpm store instead, which is the same module instance the
// Playwright runner loads — the runner and the spec therefore share one registry, and the
// tests the spec declares are the tests the runner collects.

import { pathToFileURL } from 'node:url';

import { playwrightTestPath } from './tools.mjs';

let module;
try {
  module = await import('@playwright/test');
} catch {
  module = await import(pathToFileURL(playwrightTestPath()).href);
}

// `@playwright/test` is CommonJS, so the ESM namespace carries the API on `default`.
const api = module.default ?? module;

export const test = api.test;
export const expect = api.expect;
export const devices = api.devices;
export default api;
