# Arquitectura — QNX MCP Bridge

**Categoría Devpost:** Developer Tooling & Host Tools (herramienta host que soporta software dirigido a QNX 8.0).

## 1. Visión general

```
┌──────────────────────┐   MCP (stdio / Streamable HTTP)   ┌─────────────────────────┐
│  Cliente MCP (IA)    │◄─────────────────────────────────►│  qnx-mcp-bridge (Node)  │
│  Claude, Cursor, etc │                                   │  src/server.ts          │
└──────────────────────┘                                   └───────────┬─────────────┘
                                                                       │ child_process
                                                                       ▼
                                        ┌──────────────────────────────────────────────┐
                                        │ Host con QNX SDP 8.0 (licencia QNX Everywhere)│
                                        │  qcc/qmake/make · QNX Software Center        │
                                        └──────────┬───────────────────────────────────┘
                                                   │ qemu-system-x86_64 / ssh / qconn
                                                   ▼
                                        ┌─────────────────────────────┐
                                        │ Target QEMU (QNX 8.0)       │
                                        │ ó Raspberry Pi 5 (opcional) │
                                        └─────────────────────────────┘
```

## 2. Herramientas MCP expuestas

| Tool | Args (resumen) | Qué hace | Fase |
|---|---|---|---|
| `qemu_up` | image?, arch?, cpus?, memory? | Arranca target QEMU con imagen QNX 8.0; devuelve consola/ssh endpoint | F3 (11-dic) |
| `qemu_down` | — | Detiene el target limpiamente | F3 |
| `qnx_build` | projectDir, target?, variant? | Ejecuta toolchain QNX (qcc/make) en el proyecto; devuelve stdout/stderr + exit code | F4 (12-dic) |
| `qnx_deploy` | projectDir, target | Copia artefacto al target y lo arranca (slay/spawn) | F4 |
| `target_exec` | command, target? | Ejecuta comando en el target (ssh/qconn); salida + código | F4 |
| `target_logs` | filter?, source? (slog2/serial), tail? | Lee logs y estado del target (slog2info, procesos) | F5 (13-dic) |
| `qnx_docs_search` | query | Busca en docs QNX cacheadas localmente | F5 |

Diseño: una tool = un archivo en `src/tools/`; registro central en `src/server.ts`.
Capa QNX aislada en `src/qnx/qnxClient.ts` (todo passthrough de comandos verificables, con timeout y sanitización).

## 3. Decisiones técnicas

- **TypeScript/Node (ESM, NodeNext, strict)** — misma base que el SDK MCP oficial
  (`@modelcontextprotocol/sdk` v1.32.2, MIT). Compatible con el repositorio `qnx/claude-code-qnx`
  (Node sobre QNX) del propio QNX.
- **stdio por defecto** (compatibilidad total con Claude Desktop/Code) + opción Streamable HTTP
  para uso remoto.
- **Sin credenciales en el repo**: configuración solo por variables de entorno (`.env.example`
  con placeholders; `.env` en `.gitignore`). La licencia QNX del dueño vive en su myQNX, jamás
  en el repositorio.
- **Fail-closed**: si el SDP no está instalado o la licencia ausente, las tools devuelven error
  claro (no simulan resultados) — coherente con las reglas de Jarvis y con la exigencia de
  evidencia real de QNX.
- **Evidencia QNX exigida por las reglas:** el repo incluirá (a) buildfiles/buildreal contra
  toolchain qcc, (b) salidas reales de ejecución en QEMU en `docs/evidence/`, (c) una sección
  «Evidence of QNX use» que señala archivos y funciones concretas.

## 4. Verificación de pruebas

- Unit smoke: `test/smoke.test.ts` verifica registro de tools (sin SDP).
- Integración (requiere SDP+QEMU, fase 11-dic): levantar QEMU → `qnx_build` demo → `target_exec`
  → `target_logs`. Salidas capturadas en `docs/evidence/`.
- «Genuinely builds for QNX»: incluir al menos un artefacto compilado con qcc y su transcript.

## 5. Sin dependencias instaladas (estado actual)

`package.json` declara dependencias previstas; **`node_modules` no existe**. Instalación pendiente
de aprobación del dueño. Stubs compilan con `npx tsc` solo cuando haya toolchain — ver README §6.