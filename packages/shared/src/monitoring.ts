export interface ExecutionMatrixInput {
  promptCount: number;
  providerCount: number;
  testingModeCount: number;
  repetitions: number;
}

/**
 * Number of planned observations for a monitoring run: prompts × providers × modes × repetitions.
 * Used for preflight budget checks before any job is enqueued.
 */
export function plannedObservationCount(input: ExecutionMatrixInput): number {
  const factors = [
    input.promptCount,
    input.providerCount,
    input.testingModeCount,
    input.repetitions,
  ];
  for (const n of factors) {
    if (!Number.isInteger(n) || n < 0) {
      throw new RangeError(`Execution matrix factors must be non-negative integers, got ${n}`);
    }
  }
  return factors.reduce((acc, n) => acc * n, 1);
}
