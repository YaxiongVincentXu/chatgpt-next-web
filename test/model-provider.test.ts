import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { getModelProvider } from "../app/utils/model";

describe("getModelProvider", () => {
  test("should return model and provider when input contains '@'", () => {
    const input = "model@provider";
    const [model, provider] = getModelProvider(input);
    assert.equal(model, "model");
    assert.equal(provider, "provider");
  });

  test("should return model and undefined provider when input does not contain '@'", () => {
    const input = "model";
    const [model, provider] = getModelProvider(input);
    assert.equal(model, "model");
    assert.equal(provider, undefined);
  });

  test("should handle multiple '@' characters correctly", () => {
    const input = "model@provider@extra";
    const [model, provider] = getModelProvider(input);
    assert.equal(model, "model@provider");
    assert.equal(provider, "extra");
  });

  test("should return empty strings when input is empty", () => {
    const input = "";
    const [model, provider] = getModelProvider(input);
    assert.equal(model, "");
    assert.equal(provider, undefined);
  });
});
