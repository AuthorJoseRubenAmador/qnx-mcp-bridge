/**
 * Output formatting and input validation shared by every tool in the bridge.
 *
 * Goal (product, not PoC): every tool returns structured, readable output and
 * actionable errors — a human or an AI agent can read one response and know
 * exactly what happened and what to do next.
 *
 * No external dependencies: Node standard library only, so the package runs
 * with `npm install --omit=dev` even when no compilation toolchain is present.
 */

/** Truncate a string to `max` characters with a visible cut marker. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 20))}\n… [${text.length - max} characters truncated]`;
}

/** Convert an unknown thrown value into a single-line message. */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

/** Section blocks: "== title ==" header with an indented body. */
export function section(title: string, body: string): string {
  const indented = body
    .replace(/\s+$/, "")
    .split("\n")
    .map((line) => (line ? `  ${line}` : line))
    .join("\n");
  return `=== ${title} ===\n${indented}`;
}

/** Blocks that make up a formatted tool response. */
export interface OutputBlocks {
  /** One-line summary: what was done and the outcome. */
  summary: string;
  /** `key: value` metadata (duration, endpoint, binary …). */
  details?: Record<string, string | number | boolean>;
  /** stdout / logs / result list, plain text. */
  body?: string;
  /** stderr or non-fatal warnings. */
  warnings?: string;
  /** What to do next (always set on errors or follow-up steps). */
  nextStep?: string;
}

export function formatOutput(blocks: OutputBlocks): string {
  const parts: string[] = [`OK: ${blocks.summary}`];
  if (blocks.details && Object.keys(blocks.details).length > 0) {
    const lines = Object.entries(blocks.details).map(([k, v]) => `${k}: ${v}`);
    parts.push(section("Details", lines.join("\n")));
  }
  if (blocks.body && blocks.body.trim()) {
    parts.push(section("Output", blocks.body));
  }
  if (blocks.warnings && blocks.warnings.trim()) {
    parts.push(section("Warnings", blocks.warnings));
  }
  if (blocks.nextStep && blocks.nextStep.trim()) {
    parts.push(section("Next step", blocks.nextStep));
  }
  return parts.join("\n\n");
}

/** Actionable errors: message + cause + what to do. Always returned with isError. */
export function formatError(what: string, reason: string, nextStep: string): string {
  return [`ERROR: ${what}`, section("Cause", reason), section("Next step", nextStep)].join(
    "\n\n",
  );
}

/**
 * Read and validate an input argument, returning a clear message on failure
 * (field name + expected type) instead of failing halfway through a command.
 * Returns the fallback when the argument is absent, or an error string.
 */
export function readArg<T>(
  args: Record<string, unknown>,
  name: string,
  fallback: T,
  predicate: (value: unknown) => value is T,
  expected: string,
): T | string {
  const value = args[name];
  if (value === undefined || value === null) return fallback;
  if (!predicate(value)) {
    const shown = JSON.stringify(value)?.slice(0, 80) ?? typeof value;
    return `Argument "${name}" must be ${expected}; received ${typeof value} (${shown}).`;
  }
  return value;
}

export const isString = (v: unknown): v is string => typeof v === "string";
export const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";
export const isInteger = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v);
export const isPositiveInt = (v: unknown): v is number => isInteger(v) && v >= 1;

/**
 * Validate a directory/file path before passing it to a subprocess.
 * Rejects empty paths, NUL bytes and values starting with '-' so that no
 * injected argument can turn into a hidden `qcc`/`ssh` option.
 */
export function validatePath(value: string): string | null {
  if (!value || !value.trim()) return "is empty";
  if (value.includes("\0")) return "contains a NUL byte";
  if (value.trimStart().startsWith("-")) return "must not start with '-' (looks like an option)";
  return null;
}

/** Same as validatePath but for remote command lines (spaces allowed). */
export function validateRemoteCommand(value: string): string | null {
  if (!value || !value.trim()) return "is empty";
  if (value.includes("\0")) return "contains a NUL byte";
  if (value.trimStart().startsWith("-")) return "must not start with '-'";
  return null;
}