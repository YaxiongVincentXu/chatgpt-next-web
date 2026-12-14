import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { supportsVision } from "../app/utils/vision";

describe("isVisionModel", () => {
  const isVisionModel = (model: string) => supportsVision(model, process.env.VISION_MODELS);
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, VISION_MODELS: "" };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  test("should identify vision models using regex patterns", () => {
    const visionModels = [
      "gpt-4-vision",
      "claude-3-opus",
      "gemini-1.5-pro",
      "gemini-2.0",
      "gemini-exp-vision",
      "learnlm-vision",
      "qwen-vl-max",
      "qwen2-vl-max",
      "gpt-4-turbo",
      "dall-e-3",
    ];

    visionModels.forEach((model) => {
      assert.equal(isVisionModel(model), true);
    });
  });

  test("should exclude specific models", () => {
    assert.equal(isVisionModel("claude-3-5-haiku-20241022"), false);
  });

  test("should not identify non-vision models", () => {
    const nonVisionModels = [
      "gpt-3.5-turbo",
      "gpt-4-turbo-preview",
      "claude-2",
      "regular-model",
    ];

    nonVisionModels.forEach((model) => {
      assert.equal(isVisionModel(model), false);
    });
  });

  test("should identify models from VISION_MODELS env var", () => {
    process.env.VISION_MODELS = "custom-vision-model,another-vision-model";

    assert.equal(isVisionModel("custom-vision-model"), true);
    assert.equal(isVisionModel("another-vision-model"), true);
    assert.equal(isVisionModel("unrelated-model"), false);
  });

  test("should handle empty or missing VISION_MODELS", () => {
    process.env.VISION_MODELS = "";
    assert.equal(isVisionModel("unrelated-model"), false);

    delete process.env.VISION_MODELS;
    assert.equal(isVisionModel("unrelated-model"), false);
    assert.equal(isVisionModel("gpt-4-vision"), true);
  });
});
