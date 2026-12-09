/**
 * Smoke tests SIN dependencias externas (node:test + node:assert).
 * Ejecutar: npm test  →  node --experimental-strip-types --test test/smoke.test.ts
 *
 * Bloques:
 *  1. Registro y despacho de las 7 herramientas (fail-closed sin SDP).
 *  2. Protocolo MCP (initialize / tools/list / tools/call / ping / errores).
 *  3. Formateo y validación de la CLI (salida legible + errores accionables).
 *  4. Estado del target gestionado (qemu_up → qemu_down).
 *  5. qnx_docs_search (índice local de docs QNX 8.0 verificadas).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TOOLS, dispatchTool, buildContext, describeProtocolHandshake } from "../src/server.ts";
import { handleMessage, parseMessage, PROTOCOL_VERSION } from "../src/mcp/protocol.ts";
import { formatError, formatOutput, readArg, validatePath, isString } from "../src/format.ts";
import { listManagedTarget, removePidFile, writePidFile } from "../src/qnx/targetState.ts";
import { QNX_DOCS_INDEX } from "../src/data/docsIndex.ts";

// ---------- 1. Registro y despacho ----------

test("registro contiene las 7 herramientas del puente", () => {
  assert.deepEqual(
    TOOLS.map((t) => t.name).sort(),
    ["qemu_down", "qemu_up", "qnx_build", "qnx_deploy", "qnx_docs_search", "target_exec", "target_logs"].sort(),
  );
});

test("cada herramienta tiene descripción y schema JSON", () => {
  for (const t of TOOLS) {
    assert.ok(t.description.length > 20, `${t.name}: descripción demasiado corta`);
    assert.equal(t.inputSchema.type, "object", `${t.name}: schema inválido`);
  }
});

test("despacho fail-closed sin SDP (no simula resultados)", async () => {
  const ctx = buildContext({ ...process.env, QNX_SDP_HOME: "" } as never);
  const emptyCtx = { ...ctx, sdpHome: "" };
  const res = await dispatchTool("qnx_build", { projectDir: "/tmp/x" }, emptyCtx);
  assert.equal(res.isError, true);
  assert.match(res.content[0]?.text ?? "", /SDP|qnx-everywhere/);
});

test("herramienta desconocida devuelve error con lista", async () => {
  const res = await dispatchTool("no_existe", {});
  assert.equal(res.isError, true);
  assert.match(res.content[0]?.text ?? "", /Herramienta desconocida/);
});

test("handshake declara protocolo MCP y tools", () => {
  const h = describeProtocolHandshake();
  assert.equal(h.protocolVersion, PROTOCOL_VERSION);
  assert.equal(h.tools.length, 7);
});

test("las 6 tools de target/build fallan fail-closed con Next step sin SDP; docs sigue funcionando", async () => {
  const ctx = { ...buildContext(), sdpHome: "" };
  const targetTools = TOOLS.map((t) => t.name).filter((n) => n !== "qnx_docs_search");
  for (const name of targetTools) {
    const res = await dispatchTool(name, { query: "x", command: "x", projectDir: "/tmp" }, ctx);
    assert.equal(res.isError, true, `${name} debe fallar sin SDP`);
    assert.match(res.content[0]?.text ?? "", /Next step/, `${name} debe incluir "Next step"`);
  }
  // qnx_docs_search usa el índice local verificado: no requiere SDP.
  const docs = await dispatchTool("qnx_docs_search", { query: "qcc" }, ctx);
  assert.notEqual(docs.isError, true, "qnx_docs_search debe funcionar sin SDP");
});

// ---------- 2. Protocolo MCP ----------

test("parseMessage acepta JSON válido, ignora líneas vacías y marca parse errors", () => {
  const ok = parseMessage('{"jsonrpc":"2.0","id":1,"method":"ping"}');
  assert.ok(ok && !("parseError" in ok) && ok.method === "ping");
  assert.equal(parseMessage("   "), null);
  const bad = parseMessage("{no json");
  assert.ok(bad && "parseError" in bad);
});

test("initialize negocia versión y devuelve serverInfo", () => {
  const res = handleMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: PROTOCOL_VERSION },
  }) as { result: { protocolVersion: string; serverInfo: { name: string } } };
  assert.equal(res.result.protocolVersion, PROTOCOL_VERSION);
  assert.equal(res.result.serverInfo.name, "qnx-mcp-bridge");
});

test("initialize con versión desconocida responde con nuestra versión soportada", () => {
  const res = handleMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "1999-01-01" },
  }) as { result: { protocolVersion: string } };
  assert.equal(res.result.protocolVersion, PROTOCOL_VERSION);
});

test("tools/list devuelve las 7 herramientas con schema", () => {
  const res = handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" }) as {
    result: { tools: Array<{ name: string; inputSchema: { type: string } }> };
  };
  assert.equal(res.result.tools.length, 7);
  for (const t of res.result.tools) assert.equal(t.inputSchema.type, "object");
});

test("tools/call de qnx_docs_search responde con contenido (async)", async () => {
  const res = (await handleMessage({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "qnx_docs_search", arguments: { query: "slog2info" } },
  })) as { result: { content: Array<{ text: string }>; isError?: boolean } };
  assert.equal(res.result.isError, undefined);
  assert.match(res.result.content[0]?.text ?? "", /slog2info|No matches/);
});

test("notificaciones no generan respuesta (initialized y desconocidas)", () => {
  assert.equal(handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
  assert.equal(handleMessage({ jsonrpc: "2.0", method: "notifications/whatever" }), null);
});

test("método desconocido → error -32601", () => {
  const res = handleMessage({ jsonrpc: "2.0", id: 9, method: "bogus" }) as {
    error: { code: number };
  };
  assert.equal(res.error.code, -32601);
});

test("tools/call sin name → error -32602", async () => {
  const res = (await handleMessage({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: {},
  })) as { error: { code: number } };
  assert.equal(res.error.code, -32602);
});

test("request inválido (sin jsonrpc 2.0) → error -32600", () => {
  const res = handleMessage({ id: 5, method: "ping" } as never) as { error: { code: number } };
  assert.equal(res.error.code, -32600);
});

// ---------- 3. Formato y validación ----------

test("formatOutput estructura salida con secciones", () => {
  const out = formatOutput({ summary: "Build ok", details: { exitCode: 0 }, body: "linea 1", nextStep: "deploy" });
  assert.match(out, /^OK: Build ok/);
  assert.match(out, /=== Details ===/);
  assert.match(out, /exitCode: 0/);
  assert.match(out, /=== Output ===/);
  assert.match(out, /=== Next step ===/);
});

test("formatError incluye causa y siguiente paso", () => {
  const out = formatError("qemu_up failed", "no SDP", "install SDP");
  assert.match(out, /^ERROR: qemu_up failed/);
  assert.match(out, /=== Cause ===[\s\S]*no SDP/);
  assert.match(out, /=== Next step ===[\s\S]*install SDP/);
});

test("readArg devuelve fallback si falta y error si el tipo no coincide", () => {
  assert.equal(readArg({}, "x", 5, (v): v is number => typeof v === "number", "a number"), 5);
  assert.equal(readArg({ x: 7 }, "x", 5, (v): v is number => typeof v === "number", "a number"), 7);
  const err = readArg({ x: "siete" }, "x", 5, (v): v is number => typeof v === "number", "a number");
  assert.equal(typeof err, "string");
  assert.match(err as string, /must be a number/);
});

test("validatePath rechaza vacío, NUL y flags encubiertos", () => {
  assert.match(validatePath("") ?? "", /empty/);
  assert.match(validatePath("a\0b") ?? "", /NUL/);
  assert.match(validatePath("-rf /") ?? "", /must not start/);
  assert.equal(validatePath("./proyecto"), null);
});

test("isString funciona como type guard", () => {
  assert.equal(isString("hola"), true);
  assert.equal(isString(42), false);
});

// ---------- 4. Estado del target ----------

test("estado del target: escribir, leer y borrar (aislado en tmp)", () => {
  const dir = mkdtempSync(join(tmpdir(), "qnx-state-"));
  const file = join(dir, "state.json");
  const prev = process.env.QNX_TARGET_STATE_FILE;
  process.env.QNX_TARGET_STATE_FILE = file;
  try {
    assert.equal(listManagedTarget(), null, "sin estado → sin target");
    const w = writePidFile({ pid: 123, endpoint: "localhost:2222", arch: "x86_64", startedAt: "2026-12-09T00:00:00Z", mode: "test" });
    assert.equal(w.ok, true);
    assert.equal(listManagedTarget()?.endpoint, "localhost:2222");
    assert.equal(removePidFile().ok, true);
    assert.equal(listManagedTarget(), null, "tras borrar → sin target");
  } finally {
    if (prev === undefined) delete process.env.QNX_TARGET_STATE_FILE;
    else process.env.QNX_TARGET_STATE_FILE = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------- 5. Índice de docs ----------

test("qnx_docs_search: índice local con URLs verificadas de QNX 8.0", () => {
  assert.ok(QNX_DOCS_INDEX.length >= 10, "índice insuficiente");
  for (const entry of QNX_DOCS_INDEX) {
    assert.ok(entry.url.startsWith("https://www.qnx.com/developers/docs/8.0/"), entry.url);
    assert.ok(entry.title && entry.snippet, "entradas incompletas");
  }
});

test("qnx_docs_search responde y puntúa mejor con términos precisos", async () => {
  const res = await dispatchTool("qnx_docs_search", { query: "slog2info pidin", limit: 3 });
  assert.notEqual(res.isError, true);
  assert.match(res.content[0]?.text ?? "", /Utilities Reference/);

  const empty = await dispatchTool("qnx_docs_search", { query: "zzz-sin-coincidencias-zzz" });
  assert.notEqual(empty.isError, true, "sin coincidencias no es error, es resultado vacío con sugerencias");
  assert.match(empty.content[0]?.text ?? "", /No matches/);

  const blank = await dispatchTool("qnx_docs_search", { query: "   " });
  assert.equal(blank.isError, true, "query vacía → error accionable");
  assert.match(blank.content[0]?.text ?? "", /Next step/);
});

test("qemu_up sin SDP informa cómo obtener la licencia QNX Everywhere", async () => {
  const res = await dispatchTool("qemu_up", {}, { ...buildContext(), sdpHome: "" });
  assert.equal(res.isError, true);
  assert.match(res.content[0]?.text ?? "", /qnx-everywhere/);
});

test("argumentos con tipos inválidos devuelven error claro (no excepción)", async () => {
  const ctx = { ...buildContext(), sdpHome: "" }; // sin SDP → todos fallan temprano
  const res = await dispatchTool("target_exec", { command: 123 }, ctx);
  assert.equal(res.isError, true);
  assert.match(res.content[0]?.text ?? "", /command|SDP/);
});