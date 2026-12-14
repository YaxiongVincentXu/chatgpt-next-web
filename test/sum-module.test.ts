import { describe, test } from "node:test";
import assert from "node:assert/strict";
function sum(a: number, b: number) {
  return a + b;
}

describe("sum module", () => {
  test("adds 1 + 2 to equal 3", () => {
    assert.equal(sum(1, 2), 3);
  });
});
