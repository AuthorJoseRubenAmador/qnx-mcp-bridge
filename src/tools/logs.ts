import {
  formatError,
  formatOutput,
  isInteger,
  isString,
  readArg,
  section,
  truncate,
  validatePath,
} from "../format.ts";
import { QnxClient } from "../qnx/qnxClient.ts";
import { listManagedTarget } from "../qnx/targetState.ts";
import { textResult, type ToolDefinition } from "./types.ts";

/**
 * target_logs — logs and live status of the QNX target.
 *
 * Sources (all real QNX mechanisms, invoked over SSH):
 *  - slog2      → `slog2info` (QNX system log buffer; slog2info -s for summary)
 *  - serial     → tail of the console output file (QEMU -serial log=...)
 *  - processes  → `pidin`/`ps` snapshot plus `cat /proc/loadavg`
 * Fail-closed: no SDP or no target → actionable error, never fabricated logs.
 */

const SSH_OPTIONS = ["-o", "StrictHostKeyChecking=accept-new", "-o", "BatchMode=yes"];
const LOG_SOURCES = new Set(["slog2", "serial", "processes"]);

function endpointOf(ctxEndpoint: string): string {
  return listManagedTarget()?.endpoint ?? ctxEndpoint;
}

function splitEndpoint(endpoint: string): [string, string] {
  const idx = endpoint.lastIndexOf(":");
  if (idx > 0) return [endpoint.slice(0, idx), endpoint.slice(idx + 1)];
  return [endpoint, "22"];
}

function applyFilter(lines: string[], filter: string): string[] {
  if (!filter) return lines;
  let re: RegExp;
  try {
    re = new RegExp(filter, "i");
  } catch {
    // Invalid regex → fall back to literal substring matching.
    const needle = filter.toLowerCase();
    return lines.filter((line) => line.toLowerCase().includes(needle));
  }
  return lines.filter((line) => re.test(line));
}

export const targetLogsTool: ToolDefinition = {
  name: "target_logs",
  description:
    "Read logs and status from the QNX target: slog2 buffer, serial console tail, running processes and CPU load.",
  inputSchema: {
    type: "object",
    properties: {
      source: { type: "string", enum: ["slog2", "serial", "processes"], default: "slog2" },
      filter: { type: "string", description: "Substring or regex filter for log lines" },
      tail: { type: "integer", minimum: 1, maximum: 5000, default: 100 },
      target: { type: "string" },
    },
    additionalProperties: false,
  },
  async handler(args, ctx) {
    if (!ctx.sdpHome)
      return textResult(
        formatError(
          "target_logs cannot run: QNX SDP 8.0 is not configured.",
          "QNX_SDP_HOME is empty; the bridge never fabricates target logs.",
          "Install SDP 8.0 via QNX Everywhere and export QNX_SDP_HOME, then retry.",
        ),
        true,
      );

    const source = typeof args.source === "string" && LOG_SOURCES.has(args.source) ? args.source : "slog2";
    const filter = readArg(args, "filter", "", isString, "a string (substring or regex)");
    if (typeof filter === "string" && filter.includes("\0"))
      return textResult(formatError("target_logs rejected filter.", "filter contains a NUL byte.", "Use a plain substring or regex, e.g. filter=devb-ram."), true);

    const tail = readArg(args, "tail", 100, isInteger, "an integer in 1..5000");
    const tailN = typeof tail === "number" ? Math.min(Math.max(tail, 1), 5000) : 100;

    const endpoint = endpointOf(ctx.targetEndpoint);
    const [host, portRaw] = splitEndpoint(endpoint);
    const port = Number(portRaw);

    let remoteCommand: string;
    let title: string;
    switch (source) {
      case "serial":
        remoteCommand = `tail -n ${tailN} /var/log/serial-console.log 2>/dev/null || tail -n ${tailN} /dev/ser1 2>/dev/null || echo 'serial log not found on target'`;
        title = "Serial console (tail)";
        break;
      case "processes":
        remoteCommand = `(pidin 2>/dev/null || ps -A) | tail -n ${tailN}; echo '--- load ---'; cat /proc/loadavg 2>/dev/null || uptime`;
        title = "Processes & load";
        break;
      default:
        remoteCommand = `slog2info -s 2>/dev/null; slog2info -w 2>/dev/null | tail -n ${tailN} || slog2info | tail -n ${tailN}`;
        title = "slog2 buffer";
        break;
    }

    const client = new QnxClient({ sdpHome: ctx.sdpHome, timeoutMs: ctx.commandTimeoutMs });
    const run = await client.runHost("ssh", [...SSH_OPTIONS, "-p", String(port), `root@${host}`, remoteCommand]);

    if (run.timedOut)
      return textResult(
        [
          `ERROR: target_logs timed out after ${ctx.commandTimeoutMs} ms on ${endpoint}.`,
          section("Next step", "The target may be unreachable — verify with qemu_up status or check the QEMU console window."),
        ].join("\n\n"),
        true,
      );

    if (run.exitCode !== 0 && !run.stdout)
      return textResult(
        [
          `ERROR: could not read ${source} from ${endpoint} (ssh exit ${run.exitCode}).`,
          section("Cause", truncate(run.stderr, 2000) || "no output"),
          section("Next step", "Confirm the target is up (target_exec command=\"uname -a\") and that the log source exists (slog2info for slog2; serial device for serial)."),
        ].join("\n\n"),
        true,
      );

    const rawLines = `${run.stdout}\n${run.stderr}`.split("\n").filter((l) => l.trim());
    const filtered = applyFilter(rawLines, typeof filter === "string" ? filter : "");
    const shown = filtered.slice(-tailN);

    return textResult(
      formatOutput({
        summary: `${title}: ${shown.length} line(s) from ${endpoint}.`,
        details: {
          source,
          endpoint,
          filter: filter || "(none)",
          linesReturned: shown.length,
          linesMatched: filtered.length,
        },
        body: shown.join("\n") || "(no matching lines)",
        nextStep: shown.length === 0 && filter ? "Loosen the filter or raise tail (max 5000)." : undefined,
      }),
    );
  },
};