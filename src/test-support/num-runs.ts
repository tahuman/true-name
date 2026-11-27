/** fast-check's own default number of runs per property. */
const DEFAULT_NUM_RUNS = 100;

/**
 * Number of runs for every property test.
 * Read from the environment variable PBT_NUM_RUNS so hooks can run fewer cases.
 * Falls back to fast-check's default when the variable is unset or not a positive integer.
 */
export function numRuns(): number {
  const raw = process.env["PBT_NUM_RUNS"];
  if (raw === undefined || !/^\d+$/.test(raw.trim())) {
    return DEFAULT_NUM_RUNS;
  }
  const parsed = Number(raw.trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : DEFAULT_NUM_RUNS;
}

/** Parameters to pass as the second argument of every fc.assert call. */
export function pbtParams(): { numRuns: number } {
  return { numRuns: numRuns() };
}
