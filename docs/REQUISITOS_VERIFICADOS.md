# Requisitos verificados — QNX Global Hackathon

**Fecha de verificación:** 2026-12-09 (13:41 UTC)
**Método:** `web_fetch`/`curl` de páginas públicas (solo lectura). Capturas de texto en `docs/evidence/`.
**Nota:** `web_fetch` devolvió 403 (Cloudflare) para qnx.devpost.com; se usó `curl` con User-Agent de navegador → 200. Reglas y overview descargados íntegros.

## 1. Fechas y límite exacto

| Hito | Fecha/Hora | Fuente |
|---|---|---|
| Registro + periodo de envío | 2026-11-02 11:00 am ET → **2026-12-15 2:00 pm ET (= 19:00 UTC)** | https://qnx.devpost.com/rules §1 |
| Juicio | 2027-01-15 10:00 am ET → 2027-01-29 5:00 pm ET | §1 |
| Votación comunitaria | 2027-01-15 → 2027-01-29 | §1 |
| Ganadores anunciados | ≈2027-02-04 2:00 pm ET | §1 |

- Sponsor: BlackBerry Ltd. Administrador: Devpost (§2).
- La página de inicio muestra «Deadline: Dec 15, 2026 @ 2:00pm EST». EST = UTC−5 en diciembre → **19:00 UTC**.

## 2. Elegibilidad (RD)

- ≥18 años al momento del envío (§3). Equipos y organizaciones permitidos.
- **Excluidos:** residentes/domiciliados en países donde EE.UU. o la ley local prohíban participar o recibir premio — «including, but not limited to, **Brazil, Russia, Crimea, Cuba, Iran, and North Korea** and any other country comprehensively sanctioned by OFAC» (§3).
- **República Dominicana NO figura en la lista** ni es sancionada por OFAC → **elegible**.
- Excluidos también: personal del sponsor/administrador, jueces, conflictos de interés.
- Todos los materiales en **inglés** (§4, Language Requirements).

## 3. Qué construir (Project Requirements, §4)

Debe ser un proyecto de software **que corre en o apunta a QNX 8.0**, en una de estas formas:
1. Aplicación/driver/librería/componente que corre en QNX 8.0 en cualquier hardware soportado **incluido QEMU**; **o**
2. **Herramienta host (Windows/macOS/Linux) que construye, prueba, analiza o soporta software dirigido a QNX 8.0.**

Categorías (seleccionar **exactamente 1** en el formulario):
1. **Robotics & Medical** — aplicaciones real-time donde timing/seguridad/es-fiabilidad críticos.
2. **Automotive & Mobility** — software-defined vehicle.
3. **Low-level Software** — BSPs/drivers con QNX Driver Development Kit.
4. **Developer Tooling & Host Tools** — herramientas que facilitan construir para QNX (host o target). ← **nuestra categoría**
5. **Open-Source Contribution & Ports** — requiere repo NUEVO creado en el periodo con patches/capa de porting + buildfiles QNX + instrucciones + docs; upstream referenciado por URL; NO fork del upstream.

Otros:
- **Nuevo/actualizado:** creado entre 2026-11-02 y 2026-12-15, o preexistente con actualización significativa durante el periodo (explicarlo).
- Integraciones de terceros: autorización de uso conforme a sus términos.
- No puede haberse desarrollado con financiación/licencia comercial del sponsor.

## 4. Qué enviar (Submission Requirements, §4)

1. **URL de repo público** en GitHub/GitLab/Bitbucket con TODO el código, assets e instrucciones.
2. Repo **público y open source con archivo de licencia detectable en la sección About** de la página del repo.
3. El repo debe demostrar que **genuinely builds for or runs on QNX 8.0**, «not merely that QNX 8.0 is named in the README».
4. **Una categoría.**
5. **Instrucciones de build/run** indicando: versión QNX, target (hardware o QEMU), toolchain.
6. **Descripción de texto** (features + funcionalidad).
7. **Vídeo demo < 3 minutos**: muestra el proyecto funcionando en el dispositivo para el que se construyó; subido a **YouTube público**; sin marcas de terceros ni música/material con copyright sin permiso. «Judges are not required to watch beyond three minutes».
8. **Evidence of QNX use** — la submission debe explicar cómo usa/soporta QNX: código/APIs específicas, libs/headers/buildfiles/toolchains/imagenes/config files en el repo, demo corriendo en QNX 8.0, o (para host tools) salida/funcionalidad destinada a construir/analizar/probar/desplegar/debuggear/gestionar software para QNX 8.0. Identificar archivos/funciones/salidas relevantes en la descripción.
9. Bonus **Best Codelab/Tutorial**: URL del codelab (campo dedicado, codelab escrito durante el periodo; no tiene que relacionarse con el proyecto).
10. Bonus por categoría Ports: URL del upstream + URL del pull request si aplica.
11. Acceso de prueba para jueces: repo público; el proyecto debe quedar **disponible gratis y sin restricciones** hasta que termine el periodo de juicio. Jueces pueden evaluar solo con descripción/imágenes/vídeo (§4 Testing).
12. Múltiples envíos permitidos si son únicos y sustancialmente distintos.

## 5. Premios (§8)

| Premio | Monto | Cantidad |
|---|---|---|
| Grand Prize (+podcast +coffee chat CEO) | $10.000 | 1 |
| Best of (cada una de las 5 categorías) | $4.000 | 5 |
| Runner-Up (cada categoría) | $2.000 | 5 |
| Honorable Mention | $1.000 | 3 |
| Best Codelab/Tutorial (bonus) | $3.500 | 1 |
| Best use of QNX-specific Technologies (bonus) | $3.500 | 1 |
| Community Choice | blog/social + swag | 1 |

- Un proyecto puede ganar **1 Overall + 1 Bonus + 1 Community Choice**.
- Premios pagables a individuo/equipo/organización; impuestos (W-9/W-8BEN) a cargo del ganador; entrega ≤60 días tras formularios; verificación de identidad/rol.
- **Criterios de juicio (ponderados por igual):** Technological Implementation · Design · Potential Impact · Innovation & AI Creativity (§6). Fase 1 pass/fail: encaje temático + uso real de las APIs/SDKs.
- Jueces: 9 miembros del equipo QNX (VP Engineering, Directores, etc. — ver página de inicio).

## 6. Reglas operativas de QNX

- **QNX Everywhere** (https://qnx.software/en/developers/get-started/qnx-everywhere):
  - Acceso **gratuito y perpetuo para uso no-comercial** a QNX SDP 8.0, QNX Developer Desktop y QNX Hypervisor; incluye cursos de formación gratuitos.
  - Requiere cuenta myQNX + completar el formulario de licencia QDL Non-Commercial (QDL: https://www.qnx.com/download/feature.html?programid=51624). La licencia tarda **hasta 1 hora** en aparecer en myQNX License Manager.
  - Uso no-comercial = académico, hobby, proyectos personales; **NO cubre uso comercial**.
  - «No target hardware required; QEMU works, and so does a Raspberry Pi 5» (página del hackathon).
  - Quick Start Guide: https://www.qnx.com/developers/docs/8.0/com.qnx.doc.qnxsdp.quickstart/topic/about.html
  - Índice de docs: https://www.qnx.com/developers/docs/
- **GitHub QNX:** https://github.com/qnx (demos/samples; incluye `qnx/claude-code-qnx` y `qnx/qnx-agent-skills`) y **https://github.com/qnx-ports** (2.5K+ puertos open-source; 100+ repos: boost, opencv, ros2, mosquitto, tinyxml2, googletest, numpy…). Discord: https://discord.gg/Jj4EkkrFTT · Reddit: r/QNX.

## 7. Herramientas MCP disponibles (estado del ecosistema, 2026-12-09)

Búsqueda en GitHub API (`qnx mcp`): **32 repos**, de los cuales al menos 8 son servidores MCP
directos para QNX 8.0 — todos creados durante la ventana del hackathon:

| Repo | Creado | Licencia | Nota |
|---|---|---|---|
| NikhilGogu/qnx-mcp | 2026-11-03 | Apache-2.0 | «21 typed tools; no target-shell tool» |
| martinPisacreta/qnx-host-mcp | 2026-11-04 | MIT | compila C con argumentos fijos |
| ChHaEoN/qnx-mcp-server | 2026-11-09 | MIT | «RuntimeLens» diagnóstico SSH read-only |
| zhitongblog/qnx-mcp-workbench | 2026-11-25 | MIT | Rust, Action Gateway, telemetría |
| itzmanubaba/qnx-mcp | 2026-11-29 | MIT | workbench de porting Linux→QNX |
| tedin7/qnx-mcp-copilot | 2026-12-07 | MIT | trace analyzer + policy guard |
| tannguyen-it/qnx-mcp | 2026-12-07 | Apache-2.0 | build/deploy/run/debug + checklist porting |
| johnson-thomas/qnx8-qconn-mcp | 2026-06-20 | Apache-2.0 | Go, qconn introspection (previo al hackathon) |

SDK MCP oficial: `@modelcontextprotocol/sdk` npm v1.32.2, licencia **MIT** (registry.npmjs.org, verificado 2026-12-09).

→ **Implicación estratégica:** la idea «MCP para QNX» ya existe en varios repos. Ver `RIESGOS.md`
para la estrategia de diferenciación y el análisis de solapamiento por licencia.

## 8. Fuentes consultadas

- https://qnx.devpost.com/ (overview, premios, criterios, categorías)
- https://qnx.devpost.com/rules (reglas oficiales completas)
- https://qnx.software/en/developers/get-started/qnx-everywhere (licencia/alcance)
- https://github.com/qnx y https://github.com/qnx-ports (repos oficiales)
- https://www.qnx.com/developers/docs/ (docs SDP 8.0)
- https://registry.npmjs.org/@modelcontextprotocol/sdk/latest (SDK MCP)
- GitHub Search API: `qnx mcp` y `qnx model-context-protocol`