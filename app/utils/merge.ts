// The realtime client holds a separate key and a configurable service URL.
// Exclude both from newly exported settings and from old backups on import.
export function backupSettings<T extends object>(
  settings: T,
): Omit<T, "realtimeConfig"> {
  const { realtimeConfig, ...rest } = settings as T & {
    realtimeConfig?: unknown;
  };
  return rest;
}

export function merge(target: any, source: any) {
  for (const [key, value] of Object.entries(source)) {
    if (["__proto__", "constructor", "prototype"].includes(key)) continue;
    if (value && typeof value === "object") {
      if (
        !Object.hasOwn(target, key) ||
        !target[key] ||
        typeof target[key] !== "object" ||
        Array.isArray(value) !== Array.isArray(target[key])
      ) {
        target[key] = Array.isArray(value) ? [] : {};
      }
      merge(target[key], value);
    } else {
      target[key] = value;
    }
  }
}
