// Test setup for this package's vitest suite.
//
// The vitest config's `define` rewrites `process.env.NODE_ENV` to "test" at build time, which
// is what makes React's `act()` work in jsdom; the runtime belt-and-suspenders assignment is
// left to the consumer's own setup file. This file exists so the package can declare a
// `setupFiles` entry without depending on @types/node at typecheck time.
process.env.NODE_ENV = 'test';

// Register jest-dom's `toBeInTheDocument` / `toHaveStyle` matchers. The shell package has no
// node_modules of its own, so the harness is hoisted to the sibling foundation-ui project and
// re-exported through this package's own `tests/shell/ui-shim.ts` (see that file for the
// duplicate-barrel reason). The vitest config aliases `@ottili/foundation-ui` to the shim.
import '../tests/shell/ui-shim.js';
