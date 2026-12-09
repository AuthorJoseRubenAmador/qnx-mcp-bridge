# Riesgos — QNX MCP Bridge (JI-REVENUE-001)

Análisis al 2026-12-09. Hechos verificados ≠ hipótesis marcadas.

## R1 — Solapamiento con otros equipos MCP (ALTO, verificado)

**Hecho:** existen al menos 8 servidores MCP de QNX en GitHub, **7 creados dentro de la ventana
del hackathon** (ver `REQUISITOS_VERIFICADOS.md` §7). El ecosistema «MCP + QNX» NO es una idea
solitaria. Nadie tiene estrellas (0–1 stars) → todos son nuevos, sin tracción aún.

**Implicación:** la categoría «Developer Tooling & Host Tools» tendrá varios MCP competidores.
El ganador lo decidirá la ejecución: video con demo real en QEMU, evidencia QNX concreta y
producto pulido (criterio *Design*: «complete, coherent product experience, not just a PoC»).

**Diferenciación prevista (hipótesis, a validar con el dueño):**
1. **Cobertura del ciclo completo** (build → deploy → ejecutar → logs) en una sola tool surface
   — varios rivales son read-only o solo diagnóstico.
2. **Experiencia de producto**: documentación de usuario, errores accionables, quickstart
   «de cero a target en 5 min» (apunta al criterio Design).
3. **Video < 3 min de altísima densidad**: agente IA construyendo/desplegando/leyendo logs QNX
   en vivo vía el puente.
4. Opcional: **codelab** de cara al bonus Best Codelab/Tutorial ($3.500).

## R2 — Duplicación de esfuerzo / plagio involuntario (MEDIO)

**Riesgo:** código de terceros. **Mitigación:** implementación propia desde los stubs de este
scaffold; no copiar de los repos rivales. Si se referencia algún material, citar por URL
(las reglas permiten OSS con licencia cumplida; §4 IP). Identificar en la submission qué es
original.

## R3 — Licencia QNX no-comercial vs uso de Jarvis (MEDIO)

**Hecho:** la QDL no-comercial cubre uso no comercial y NO cubre uso comercial
(qnx.software FAQ). El SDP 8.0 solo debe instalarse en la estación del hackathon/trabajo propio,
**nunca en infraestructura de clientes de Jarvis**. El hackathon es no comercial → compatible.

## R4 — Ventana de tiempo corta (MEDIO)

7 días (9→15-dic), de los cuales 1 requiere acción humana (licencia myQNX, puede tardar 1 h).
**Mitigación:** feature-freeze 13-dic; repo+video 14-dic; envío objetivo 15-dic 15:00 UTC
(colchón de 4 h). Si la licencia se retrasa >24 h: construir y probar todo lo host-side con
mocks y dejar la integración QEMU para el día que llegue (los stubs ya están separados para eso).

## R5 — El repo debe probar build real en QNX 8.0 (MEDIO-ALTO)

Las reglas rechazan envíos donde «QNX 8.0» solo se nombra en el README. **Mitigación:** transcript
real de qcc + salida de QEMU en `docs/evidence/`, y sección «Evidence of QNX use» con archivos y
funciones identificados. Verificado hoy en las reglas §4.

## R6 — Vídeo < 3 min, YouTube público, sin música de terceros (BAJO)

**Mitigación:** audio de voz + pantalla, sin música con copyright; guion en `docs/VIDEO_PLAN.md`
(pendiente de crear en fase 13-dic); subir el 13-dic para dar tiempo a revisión.

## R7 — Fallas de plataforma (BAJO, verificado)

- `web_fetch` → 403 Cloudflare en devpost; resuelto con `curl`+UA (hoy).
- Proveedor de búsqueda web `duckduckgo` falló hoy; se usó GitHub API como alternativa.
- Si Devpost falla el día del envío: enviar con horas de antelación (regla: no dejarlo a las 19:00 UTC).

## R8 — Elegibilidad (RESUELTO, verificado)

RD no está en la lista de excluidos de las reglas §3 → elegible. Riesgo residual: si BlackBerry
enmendara las reglas (§11 lo permite) — re-verificar `qnx.devpost.com/rules` el 14-dic.

## R9 — Reglas cambiantes (BAJO)

§11 permite enmiendas publicadas en la web. **Mitigación:** re-leer reglas el 14-dic antes del envío.

## R10 — Identidad/afiliación en la submission (BAJO)

Premios se verifican por identidad/rol (§8). El dueño es el entrant; Jarvis es asistencia
técnica contratada internamente — las reglas permiten «technical assistance» si la submission
es obra propia/intelectual del entrant (§4 IP). Mantener el trabajo final bajo revisión y
aprobación del dueño.