#!/usr/bin/env node
/**
 * QNX MCP Bridge — entry point.
 *
 * Three modes:
 *   (no args)         MCP server over stdio (JSON-RPC 2.0, newline-delimited),
 *                     spec 2025-06-18. This is how Claude/any MCP client runs it.
 *   --call <tool> [--args '<json>']
 *                     CLI: invoke one of the 7 tools directly with formatted
 *                     stdout output. Exit code 0 on success, 1 on tool error.
 *   --diagnostic | -d Health check: server info, SDP/target state, tool registry.
 *
 * No runtime dependencies (stdlib only) — runs with `npm install --omit=dev`.
 */
import { createInterface } from "node:readline";
import { loadConfig } from "./config.ts";
import { SERVER_INFO, TOOLS, buildContext, describeProtocolHandshake, dispatchTool } from "./server.ts";
import { handleMessage, parseMessage } from "./mcp/protocol.ts";
import { errorMessage, formatError, section, truncate } from "./format.ts";
import { listManagedTarget } from "./qnx/targetState.ts";

const USAGE = `QNX MCP Bridge v${SERVER_INFO.version} — MCP server for QNX 8.0 development

Usage:
  node src/index.ts                      Start MCP server on stdio (for MCP clients)
  node src/index.ts --diagnostic         Print server/SDP/target status
  node src/index.ts --list               List the 7 available tools
  node src/index.ts --call <tool> [--args '{"key":"value"}']
                                         Run one tool with formatted output
  node src/index.ts --help               Show this help

Environment:
  QNX_SDP_HOME         Path to QNX SDP 8.0 root (contains qnxsdp-env.sh) — required
                       by all target/build tools (fail-closed without it)
  QNX_TARGET_ARCH      x86_64 (default) | aarch64
  QNX_TARGET_ENDPOINT  ssh endpoint of the target (default localhost:2222)
  QNX_COMMAND_TIMEOUT_MS   per-command timeout (default 60000)
  QNX_DOCS_CACHE_DIR   optional dir for extra cached docs (qnx_docs_search uses
                       the bundled verified index either way)
  QNX_TARGET_STATE_FILE    optional path of the managed-target state file

Docs: https://www.qnx.com/developers/docs/8.0/`;

function printDiagnostic(): void {
  const config = loadConfig();
  const handshake = describeProtocolHandshake();
  const target = listManagedTarget();
  const lines = [
    `${SERVER_INFO.name} v${SERVER_INFO.version} — diagnostic`,
    "",
    section(
      "Server",
      [
        `mode: MCP over stdio (JSON-RPC 2.0, protocol ${handshake.protocolVersion})`,
        `tools registered: ${handshake.tools.length} (${handshake.tools.join(", ")})`,
      ].join("\n"),
    ),
    section(
      "QNX SDP 8.0",
      config.sdpHome
        ? `sdpHome: ${config.sdpHome}\nenvironment script: ${config.sdpHome}/qnxsdp-env.sh (must exist for builds)`
        : "sdpHome: NOT CONFIGURED (QNX_SDP_HOME is empty)\n→ target/build tools fail closed with an actionable error",
    ),
    section(
      "Target",
      target
        ? `managed target: ${target.endpoint} (${target.arch}, pid ${target.pid}, since ${target.startedAt})`
        : `endpoint (default): ${config.targetEndpoint} | arch: ${config.targetArch}\nmanaged target: none (call qemu_up to register one)`,
    ),
    section("Timeouts", `commandTimeoutMs: ${config.commandTimeoutMs}`),
    "",
    "Next step: `npm run dev -- --list` to see the tools, or start the MCP server without arguments.",
  ];
  console.log(lines.join("\n"));
}

async function runCliCall(tool: string, argsJson: string): Promise<number> {
  let args: Record<string, unknown> = {};
  if (argsJson) {
    try {
      const parsed: unknown = JSON.parse(argsJson);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        console.error(
          formatError("--args must be a JSON object.", `Received ${Array.isArray(parsed) ? "an array" : typeof parsed}.`, 'Example: --args \'{"projectDir":"./demo"}\''),
        );
        return 1;
      }
      args = parsed as Record<string, unknown>;
    } catch (err: unknown) {
      console.error(
        formatError("--args is not valid JSON.", errorMessage(err), 'Example: --args \'{"projectDir":"./demo"}\''),
      );
      return 1;
    }
  }
  const result = await dispatchTool(tool, args, buildContext());
  if (result.isError) {
    console.error(result.content.map((c) => c.text).join("\n"));
    return 1;
  }
  console.log(result.content.map((c) => c.text).join("\n"));
  return 0;
}

function listTools(): void {
  const rows = TOOLS.map((t) => {
    const required = (t.inputSchema.required as string[] | undefined)?.join(", ") || "—";
    const props = Object.keys((t.inputSchema.properties as Record<string, unknown>) ?? {}).join(", ");
    return `  ${t.name.padEnd(16)} args: ${props || "(none)"} | required: ${required}\n    ${truncate(t.description, 160)}`;
  });
  console.log([`${SERVER_INFO.name} — ${TOOLS.length} tools`, "", ...rows].join("\n"));
}

function startMcpServer(): void {
  const rl = createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });
  console.error(`[${SERVER_INFO.name}] v${SERVER_INFO.version} MCP server listening on stdio (protocol 2025-06-18)`);
  rl.on("line", (line: string) => {
    const msg = parseMessage(line);
    if (msg === null) return; // blank line
    if ("parseError" in msg) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: invalid JSON" } })}\n`,
      );
      return;
    }
    const pending = handleMessage(msg);
    if (pending === null) return; // notification: no response per spec
    void Promise.resolve(pending).then((response) => {
      if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
    });
  });
  rl.on("close", () => process.exit(0));
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);

  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE);
    process.exit(0);
  }
  if (argv.includes("--diagnostic") || argv.includes("-d")) {
    printDiagnostic();
    process.exit(0);
  }
  if (argv.includes("--list")) {
    listTools();
    process.exit(0);
  }
  const callIdx = argv.indexOf("--call");
  if (callIdx !== -1) {
    const tool = argv[callIdx + 1];
    if (!tool) {
      console.error(
        formatError("--call requires a tool name.", "No tool name after --call.", `Available: ${TOOLS.map((t) => t.name).join(", ")}`),
      );
      process.exit(2);
    }
    const argsIdx = argv.indexOf("--args");
    const argsJson = argsIdx !== -1 ? argv[argsIdx + 1] ?? "" : "";
    process.exit(await runCliCall(tool, argsJson));
  }

  // Default: MCP server over stdio.
  startMcpServer();
}

main().catch((err: unknown) => {
  console.error(formatError("QNX MCP Bridge crashed unexpectedly.", errorMessage(err), "Report the stack trace above; the bridge logs errors to stderr only."));
  process.exit(1);
});