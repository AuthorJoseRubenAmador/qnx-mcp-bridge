/**
 * Tipos locales de herramientas MCP.
 *
 * Definidos aquí (sin importar el SDK) para que la lógica de herramientas sea
 * independiente y testeable SIN dependencias instaladas. El adaptador al SDK
 * oficial (@modelcontextprotocol/sdk, MIT) se conecta en src/server.ts cuando
 * se instalen las dependencias (fase 10-dic).
 */

export type JsonSchema = Record<string, unknown>;

export interface ToolContext {
  sdpHome: string;
  targetArch: "x86_64" | "aarch64";
  targetEndpoint: string;
  commandTimeoutMs: number;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  handler: (args: Record<string, unknown>, ctx: ToolContext) => Promise<ToolResult>;
}

export interface ToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

export function textResult(text: string, isError = false): ToolResult {
  return { content: [{ type: "text", text }], ...(isError ? { isError: true } : {}) };
}