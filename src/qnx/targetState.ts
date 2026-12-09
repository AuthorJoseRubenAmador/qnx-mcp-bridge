/**
 * Shared state of the managed QNX target.
 *
 * qemu_up registers the target here (a small JSON file, git-ignored); qemu_down
 * clears it; target_exec / target_logs / qnx_deploy read the endpoint from it
 * so all seven tools agree on a single target. Fail-closed: an absent file
 * means "no target", never an implicit default.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export interface TargetState {
  /** Process id of the managed VM process (bridge process until SDP phase). */
  pid: number;
  /** ssh/console endpoint, e.g. localhost:2222. */
  endpoint: string;
  arch: "x86_64" | "aarch64";
  /** ISO timestamp of registration. */
  startedAt: string;
  /** How the target is driven: "bridge" (this process) or "mkqnximage". */
  mode: string;
}

export interface StateResult {
  ok: boolean;
  path: string;
  error?: string;
}

function statePath(): string {
  const custom = process.env.QNX_TARGET_STATE_FILE;
  if (custom && custom.trim()) return resolve(custom);
  return resolve(process.cwd(), ".qnx-target.json");
}

export function writePidFile(state: TargetState): StateResult {
  const path = statePath();
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
    return { ok: true, path };
  } catch (err: unknown) {
    return { ok: false, path, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Returns the managed target, or null when none is registered. */
export function listManagedTarget(): TargetState | null {
  const path = statePath();
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as TargetState;
    if (typeof parsed?.endpoint !== "string" || typeof parsed?.pid !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function removePidFile(): StateResult {
  const path = statePath();
  try {
    if (existsSync(path)) rmSync(path);
    return { ok: true, path };
  } catch (err: unknown) {
    return { ok: false, path, error: err instanceof Error ? err.message : String(err) };
  }
}