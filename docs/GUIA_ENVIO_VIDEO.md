# Guía de video + submission — QNX Global Hackathon (completada por Jarvis 09/12 17:0x UTC)
Cierre: **15-dic-2026 19:00 UTC (3:00 p.m. RD)** · Reglas: video YouTube público **< 3 min**,
"judges are not required to watch beyond three minutes". Todo en inglés.

## Guion del video (meta: 2:45)
| Tiempo | Qué mostrar | Criterio del juez que cubre |
|---|---|---|
| 0:00-0:15 | **DEMO VIVA en los primeros 15 s**: `qemu_up` enciende el target, `target_logs` muestra slog2 | Technological Implementation |
| 0:15-0:45 | Problema: desarrollar para QNX sin hardware ni familiaridad cuesta días; el puente lo reduce a 7 llamadas MCP para agentes IA | Potential Impact |
| 0:45-2:10 | Recorrido de las 7 tools sobre QEMU real: build del telemetry-agent con `qnx_build`, deploy, exec, logs, docs search — con salida real en pantalla | Working, non-trivial implementation |
| 2:10-2:30 | Interfaz/UX: salida formateada del CLI + conectando un cliente MCP (Claude Desktop) | Design ("complete product experience") |
| 2:30-2:45 | APIs nativas QNX usadas (slog2, Neutrino buildfile) + cierre con impacto (robótica/automotriz/telemetría) | Innovation & AI Creativity |
- Grabar con pantalla real del terminal; NADA de slides como demo. Cortar silencios/setup.
- Título sugerido: "QNX MCP Bridge — Drive a QNX 8.0 target from any AI agent".
- Subir como público, sin restricción; copiar URL para el formulario.

## Submission Devpost (borrador EN)
- **Category:** Developer Tooling & Host Tools (una sola).
- **Repo URL:** https://github.com/<org>/qnx-mcp-bridge — LICENSE visible arriba (MIT ✓).
- **Video URL:** <pegar tras subir>.
- **Description (listas):**
  - Evidence of QNX use: `examples/telemetry-agent/` (buildfile Neutrino + `slog2_register`/`slog2_string`), 2 compiler invocations verificados (qcc one-shot + make con buildfile), utils QNX (`slog2info`, `pidin`) — ver README §3.
  - Build & run: README §2 (SDP 8.0, target x86_64 QEMU, comandos literales).
  - Real engineering: MCP stdio JSON-RPC 2025-06-18, 7 tools, 25 tests sin dependencias externas.
- **Bonus:** marcar si procede "Best use of QNX-specific Technologies" (slog2 nativo) y "Best Codelab" (README §3.2 como tutorial).
- CARGA el formulario ANTES del 15-dic 17:00 UTC (colchón de 2 h).

## Checklist del dueño (humanos)
☐ Licencia QNX Everywhere (myQNX) — ya tiene perfil ✓, falta solicitar SDP (≤1h)
☐ Revisar y aprobar este README/writeup
☐ Aprobar guion de video (esta guía)
☐ Clic Submit en qnx.devpost.com con la URL del video
