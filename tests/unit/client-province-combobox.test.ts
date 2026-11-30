import { describe, expect, it } from "vitest";
import { stepActive } from "../../src/client/combobox-step.js";

describe("T-63 · province combobox: arrow keys", () => {
  it("T-63: with no province shown, the arrows select nothing, so Enter cannot clear the filter", () => {
    expect(stepActive(-1, 1, 0)).toBe(-1);
    expect(stepActive(-1, -1, 0)).toBe(-1);
  });

  it("T-63: the arrows move within the list and stop at both ends", () => {
    expect(stepActive(-1, 1, 3)).toBe(0);
    expect(stepActive(0, 1, 3)).toBe(1);
    expect(stepActive(2, 1, 3)).toBe(2);
    expect(stepActive(0, -1, 3)).toBe(0);
  });
});
