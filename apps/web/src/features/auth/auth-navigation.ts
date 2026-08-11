type LocationState = {
  from?: unknown;
};

export function safeAuthDestination(state: unknown): string {
  const from = (state as LocationState | null)?.from;
  return typeof from === "string" && /^\/app(?:[/?#]|$)/.test(from)
    ? from
    : "/app";
}
