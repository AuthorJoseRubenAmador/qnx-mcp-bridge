/**
 * MCP protocol handling (JSON-RPC 2.0, newline-delimited over stdio).
 *
 * Implements the Model Context Protocol messages the bridge needs —
 * initialize, tools/list, tools/call and ping — directly against the spec
 * (protocol version 2025-06-18), with zero runtime dependencies. The official
 * SDK remains an optional future swap; everything here is testable as pure
 * functions.
 *
 * Reference: https://modelcontextprotocol.io/specification/2025-06-18
 */
import { SERVER_INFO, TOOLS, buildContext, dispatchTool } from "../server.ts";
import { errorMessage, truncate } from "../format.ts";

export const PROTOCOL_VERSION = "2025-06-18";
export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;

export interface JsonRpcMessage {
  jsonrpc?: unknown;
  id?: string | number | null;
  method?: unknown;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

/** Parse a raw stdin line into a JSON-RPC message (null when not an object). */
export function parseMessage(line: string): JsonRpcMessage | { parseError: true } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    return parsed as JsonRpcMessage;
  } catch {
    return { parseError: true };
  }
}

function isNotification(msg: JsonRpcMessage): boolean {
  return msg.id === undefined || msg.id === null;
}

function errorResponse(id: string | number | null, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

/**
 * Handle one parsed message. Returns a response, or null for notifications
 * (and unknown notifications, which per spec must be ignored, not rejected).
 * `tools/call` resolves asynchronously because tool handlers are async.
 */
export function handleMessage(
  msg: JsonRpcMessage,
  requestId: string | number | null = null,
): JsonRpcResponse | null | Promise<JsonRpcResponse | null> {
  const id = msg.id === undefined || msg.id === null ? requestId : msg.id;
  const isNotificationMsg = isNotification(msg);

  if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    if (isNotificationMsg) return null;
    return errorResponse(id, INVALID_REQUEST, "Invalid JSON-RPC 2.0 request (jsonrpc must be '2.0' and method a string).");
  }

  switch (msg.method) {
    case "initialize": {
      const requested = typeof msg.params?.protocolVersion === "string" ? msg.params.protocolVersion : "";
      const negotiated = (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
        ? requested
        : PROTOCOL_VERSION;
      return {
        jsonrpc: "2.0",
        id: id ?? null,
        result: {
          protocolVersion: negotiated,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: SERVER_INFO.name, version: SERVER_INFO.version },
          instructions:
            "QNX MCP Bridge: 7 tools to build, deploy, run and debug software for QNX 8.0. " +
            "Requires QNX SDP 8.0 (QNX_SDP_HOME); tools fail closed with actionable errors when it is missing.",
        },
      };
    }
    case "notifications/initialized":
    case "notifications/cancelled":
      return null; // notifications: never answered
    case "ping":
      return { jsonrpc: "2.0", id: id ?? null, result: {} };
    case "tools/list":
      return {
        jsonrpc: "2.0",
        id: id ?? null,
        result: {
          tools: TOOLS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
        },
      };
    case "tools/call": {
      const name = msg.params?.name;
      if (typeof name !== "string") {
        if (isNotificationMsg) return null;
        return errorResponse(id, INVALID_PARAMS, 'tools/call requires params.name (string).');
      }
      const rawArgs = msg.params?.arguments;
      const args: Record<string, unknown> =
        typeof rawArgs === "object" && rawArgs !== null && !Array.isArray(rawArgs)
          ? (rawArgs as Record<string, unknown>)
          : {};
      // Tool handlers never throw (dispatchTool catches), but guard anyway so
      // the transport never dies on an unexpected failure.
      return dispatchTool(name, args, buildContext()).then(
        (result) => ({
          jsonrpc: "2.0",
          id: id ?? null,
          // MCP wraps tool output; text is truncated to keep transcripts sane.
          result: {
            content: result.content.map((c) => ({ ...c, text: truncate(c.text, 20000) })),
            ...(result.isError ? { isError: true } : {}),
          },
        }),
        (err: unknown) => ({
          jsonrpc: "2.0",
          id: id ?? null,
          error: { code: INTERNAL_ERROR, message: `Tool dispatch failed: ${errorMessage(err)}` },
        }),
      );
    }
    default: {
      if (isNotificationMsg) return null; // unknown notifications are ignored
      return errorResponse(id, METHOD_NOT_FOUND, `Method not found: ${msg.method}`);
    }
  }
}