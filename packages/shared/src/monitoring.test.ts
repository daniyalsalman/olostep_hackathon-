import { describe, expect, it } from "vitest";
import { plannedObservationCount } from "./monitoring";

describe("plannedObservationCount", () => {
  it("multiplies the execution matrix (spec 9.4 examples)", () => {
    expect(
      plannedObservationCount({
        promptCount: 30,
        providerCount: 3,
        testingModeCount: 1,
        repetitions: 1,
      }),
    ).toBe(90);
    expect(
      plannedObservationCount({
        promptCount: 30,
        providerCount: 3,
        testingModeCount: 2,
        repetitions: 2,
      }),
    ).toBe(360);
  });

  it("returns 0 when any dimension is empty", () => {
    expect(
      plannedObservationCount({
        promptCount: 0,
        providerCount: 3,
        testingModeCount: 1,
        repetitions: 1,
      }),
    ).toBe(0);
  });

  it("rejects negative or fractional factors", () => {
    expect(() =>
      plannedObservationCount({
        promptCount: -1,
        providerCount: 1,
        testingModeCount: 1,
        repetitions: 1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      plannedObservationCount({
        promptCount: 1.5,
        providerCount: 1,
        testingModeCount: 1,
        repetitions: 1,
      }),
    ).toThrow(RangeError);
  });
});
