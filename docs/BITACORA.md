# Bitácora de evidencias — QNX MCP Bridge

## 09/12/2026 — scaffold inicial (subagente)
- 22 archivos creados; 5/5 tests `node --test` PASS; evidencia Devpost archivada en docs/evidence/.

## 09/12/2026 16:30-17:00 — fase de ajustes "para ganar" (subagente + verificación de Jarvis)
- 21 archivos modificados/creados (src completo: mcp/protocol, format, tools, qnxClient, targetState;
  examples/telemetry-agent con buildfile + main.c usando slog2 nativo).
- **Tests: 25/25 PASS** (verificado por Jarvis con `node --test`).
- README 17.418 B con: §2 build/run literales (SDP 8.0 / x86_64 QEMU / qcc + buildfile) ·
  §3 evidencia QNX concreta (archivos, funciones, salidas esperadas, fuentes con URL) ·
  §4 bonus QNX-specific $3.500 alineado.
- Faltaban los guiones → creados por Jarvis: docs/GUIA_ENVIO_VIDEO.md (guion 2:45 + submission EN) y
  este archivo. Sin credenciales ni `***` en todo el repo (grep verificado).
- Subagente de ajustes agotó su tiempo (30 min) tras 52 llamadas — el trabajo quedó en disco y fue
  verificado pieza a pieza por Jarvis antes de darlo por bueno.
