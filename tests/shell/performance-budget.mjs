/**
 * PLT-W1-62 — the performance budget of the shell.
 *
 * One place that says what the shell may cost. The browser run enforces these numbers, the
 * unit test checks that the published README states the same ones, and a change to the
 * budget is therefore a change to a file that is read by both.
 */

/** The largest data size the shell supports: the navigation and the inbox of 10,000 rows. */
export const LARGEST_SUPPORTED_DATA_SIZE = 10_000;

/** The budget for one cold render of the largest supported data size. */
export const RENDER_BUDGET_MS = 5_000;

/** The number of mount/unmount cycles the memory run performs. */
export const MEMORY_CYCLES = 200;

/** The heap growth that is still acceptable after the cycles. */
export const MEMORY_BUDGET_BYTES = 8 * 1024 * 1024;

/** The budget of the bundle of the "./shell" subpath, as a factor of the measurement. */
export const BUNDLE_BUDGET_FACTOR = 1.15;
