import { VISION_MODEL_REGEXES, EXCLUDE_VISION_MODEL_REGEXES } from "../constant";

export function supportsVision(model: string, visionModels?: string) {
  const envVisionModels = visionModels?.split(",").map((m) => m.trim());
  if (envVisionModels?.includes(model)) {
    return true;
  }
  return (
    !EXCLUDE_VISION_MODEL_REGEXES.some((regex) => regex.test(model)) &&
    VISION_MODEL_REGEXES.some((regex) => regex.test(model))
  );
}
