import { loadConfig, type BridgeConfig } from "./config.ts";
import { PROTOCOL_VERSION } from "./mcp/protocol.ts";
import { qemuUpTool, qemuDownTool } from "./tools/qemu.ts";
import { qnxBuildTool } from "./tools/build.ts";
import { qnxDeployTool, targetExecTool } from "./tools/deploy.ts";
import { targetLogsTool } from "./tools/logs.ts";
import { qnxDocsSearchTool } from "./tools/docs.ts";
import type { ToolContext, ToolDefinition, ToolResult } from "./tools/types.ts";

export const SERVER_INFO = {
  name: "qnx-mcp-bridge",
  version: "1.0.0",
} as const;

/** Registro central de todas las herramientas expuestas por el puente. */
export const TOOLS: readonly ToolDefinition[] = [
  qemuUpTool,
  qemuDownTool,
  qnxBuildTool,
  qnxDeployTool,
  targetExecTool,
  targetLogsTool,
  qnxDocsSearchTool,
] as const;

export function buildContext(config: BridgeConfig = loadConfig()): ToolContext {
  return {
    sdpHome: config.sdpHome,
    targetArch: config.targetArch,
    targetEndpoint: config.targetEndpoint,
    commandTimeoutMs: config.commandTimeoutMs,
  };
}

/** Despacha una llamada de herramienta por nombre. Nunca lanza: devuelve isError. */
export async function dispatchTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolContext = buildContext(),
): Promise<ToolResult> {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) {
    return {
      content: [{ type: "text", text: `Herramienta desconocida: ${name}. Disponibles: ${TOOLS.map((t) => t.name).join(", ")}` }],
      isError: true,
    };
  }
  try {
    return await tool.handler(args, ctx);
  } catch (err: unknown) {
    return {
      content: [{ type: "text", text: `Error en ${name}: ${err instanceof Error ? err.message : String(err)}` }],
      isError: true,
    };
  }
}

/**
 * Handshake metadata used by --diagnostic and the smoke tests. The live MCP
 * transport in src/mcp/protocol.ts implements the same protocol version.
 */
export function describeProtocolHandshake(): { protocolVersion: string; tools: string[] } {
  return { protocolVersion: PROTOCOL_VERSION, tools: TOOLS.map((t) => t.name) };
}