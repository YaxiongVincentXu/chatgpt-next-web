import assert from "node:assert/strict";
import { test } from "node:test";
import { backupSettings, merge } from "../../app/utils/merge";

test("backup settings leave realtime credentials and endpoints on the device", () => {
  const settings = {
    theme: "dark",
    realtimeConfig: {
      apiKey: "personal",
      azure: { endpoint: "https://example.invalid" },
    },
  };
  assert.deepEqual(backupSettings(settings), { theme: "dark" });
  assert.equal(settings.realtimeConfig.apiKey, "personal");
});
test("merging backup data preserves ordinary fields and ignores reserved object keys", () => {
  const data = { nested: { previous: 1 } };
  merge(data, {
    nested: {
      next: 2,
      constructor: "reserved",
      prototype: "reserved",
      ["__proto__"]: "reserved",
    },
    items: [1, 2],
  });
  assert.deepEqual(data, { nested: { previous: 1, next: 2 }, items: [1, 2] });
});
