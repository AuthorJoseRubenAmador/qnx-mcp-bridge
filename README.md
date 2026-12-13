# QNX MCP Bridge

![tests](https://img.shields.io/badge/tests-25%2F25%20passing-brightgreen) ![license](https://img.shields.io/badge/license-MIT-blue) ![node](https://img.shields.io/badge/node-%E2%89%A520-green) ![qnx](https://img.shields.io/badge/QNX-SDP%208.0-black)

## ⚡ Quickstart — judge, you can test this in under 5 minutes

```sh
git clone https://github.com/AuthorJoseRubenAmador/qnx-mcp-bridge.git
cd qnx-mcp-bridge
npm install --omit=dev     # zero runtime dependencies
npm test                   # → tests 25 / pass 25 / fail 0 (~1 s, offline)
npm run doctor             # health check: SDP/target status + tool registry
npm run tools              # list the 7 MCP tools with typed arguments

# fail-closed proof (no QNX SDP needed): never fakes a build
npm run dev -- --call qnx_build --args '{"projectDir":"./examples/telemetry-agent"}'
# → ERROR + Cause + Next step, exit code 1

# offline docs search (bundled verified QNX 8.0 index)
npm run dev -- --call qnx_docs_search --args '{"query":"slog2info qcc","limit":2}'
```

Full judge instructions: `docs/SUBMISSION_TEXTS_EN.md` §8. With a free QNX Everywhere license
(`source /opt/qnx800/qnxsdp-env.sh && export QNX_SDP_HOME=/opt/qnx800`) you can run the full
QEMU loop — see §2 below.

---

> **MCP server that lets AI agents build, deploy, run and debug software for QNX 8.0** —
> one tool surface for the full loop: `qemu_up → qnx_build → qnx_deploy → target_exec → target_logs`,
> plus `qemu_down` and `qnx_docs_search`.
>
> **Entry for the QNX Global Hackathon** — category: *Developer Tooling & Host Tools*.
> Deadline: Dec 15, 2026, 2:00 pm EST (19:00 UTC) · https://qnx.devpost.com/

---

## 1. What it does

QNX MCP Bridge is a **host tool** (runs on Linux/macOS/Windows dev machines) that exposes a
[Model Context Protocol](https://modelcontextprotocol.io) server over stdio. Any MCP client —
Claude Desktop/Code, Cursor, custom agents — connects to it and gets 7 typed tools that drive a
real QNX 8.0 development workflow:

| Tool | What it does |
|---|---|
| `qemu_up` | Registers/starts a QNX 8.0 target (QEMU x86_64/aarch64 or Quickstart VM) and returns its endpoint |
| `qemu_down` | Stops and releases the managed target cleanly |
| `qnx_build` | Builds a project with the SDP 8.0 toolchain (`make` for buildfiles/Makefiles, `qcc` for one-shot compiles) — returns command, exit code, stdout/stderr |
| `qnx_deploy` | Copies the built artifact to the target over `scp` and starts it |
| `target_exec` | Runs a command on the target over `ssh` and returns output + exit code |
| `target_logs` | Reads the QNX system log (`slog2info`), serial console tail, and process/load status |
| `qnx_docs_search` | Searches a bundled, verified index of official QNX SDP 8.0 docs (works offline) |

**Fail-closed by design:** without QNX SDP 8.0 configured (`QNX_SDP_HOME`), target/build tools
return an *actionable* error (`Cause` + `Next step`) and **never simulate results** — what the
hackathon rules demand as “genuine engineering effort”.

**Product, not a PoC:** formatted output sections (`OK/ERROR`, `Details`, `Output`, `Warnings`,
`Next step`), input validation (types, path/flag-injection guards, NUL bytes), timeouts,
structured exit codes, a `--diagnostic` health check, `--list`, a CLI `--call` mode, and 25
automated tests (`npm test`).

---

## 2. Build & run — literal commands (QNX 8.0 / x86_64 QEMU / SDP 8.0)

> All commands below are the exact ones used in this project. Sources verified 2026-12-09
> against the official *QNX SDP 8.0 Quickstart Guide* (§ “Using the command line to develop
> your program”): https://www.qnx.com/developers/docs/8.0/com.qnx.doc.qnxsdp.quickstart/topic/your_program.html

### 2.1 Prerequisites

| Item | Value |
|---|---|
| QNX version | **QNX OS 8.0** (SDP 8.0) |
| Target | **QEMU x86_64** (`x86_64` guest; `aarch64` also supported) |
| Toolchain | **QNX SDP 8.0** (QNX Everywhere non-commercial license, free) — `qcc`, `make`, `mkqnximage`, `scp`, `ssh` |
| Host | Linux x86_64 (SDP does not support ARM hosts or macOS), Node.js ≥ 20 |

### 2.2 Install the bridge

```sh
git clone https://github.com/AuthorJoseRubenAmador/qnx-mcp-bridge.git
cd qnx-mcp-bridge
npm install --omit=dev        # zero runtime deps → succeeds without the SDK too
```

### 2.3 Set up the QNX SDP 8.0 environment (exact Quickstart commands)

```sh
# 1) get the free license (myQNX + QNX Everywhere form, ~5 min):
#    https://qnx.software/en/developers/get-started/qnx-everywhere
# 2) install SDP 8.0 (QNX Software Center) → e.g. /opt/qnx800
# 3) activate the SDP environment in every shell you build in:
source /opt/qnx800/qnxsdp-env.sh
```

`qnxsdp-env.sh` is the environment script shipped with SDP 8.0 (it sets `QNX_TARGET`,
`QNX_HOST` and prepends the toolchain to `PATH`). The bridge sources this exact script
(`src/qnx/qnxClient.ts`) before running `qcc`/`make`.

### 2.4 The two verified QNX compiler invocations

```sh
# one-shot compile (Quickstart canonical example → prints "Hello QNX!")
qcc -o hello hello.c
scp hello root@<target-ip>:/tmp     # then on the target: cd /tmp && ./hello

# buildfile/make flow (used by examples/telemetry-agent)
make -j4                            # resolves the buildfile's $(CC) rules with qcc
```

> **Honest note on `qscc`:** the task brief mentioned `qscc`, but it appears **nowhere** in the
> public QNX 7.1/8.0 documentation (both `indexTerms` indexes checked 2026-12-09) nor in any
> searchable public corpus. To keep this README strictly verifiable, only commands confirmed in
> the official Quickstart are documented: `qcc`, `make`, `mkqnximage`, `scp`, `ssh`,
> `slog2info`, `pidin`, `qnxsdp-env.sh`. If the installed SDP ships an extra wrapper, verify it
> with `source qnxsdp-env.sh && which qscc` before adding it here.

### 2.5 Start a QNX 8.0 target on QEMU (x86_64)

```sh
export QNX_SDP_HOME=/opt/qnx800

# Quickstart VM flow (documented in SDP 8.0 Quickstart):
mkqnximage --type=vmware        # once: generate the VM image
mkqnximage --run                # start the VM
mkqnximage --getip              # → e.g. 192.168.91.128

# raw IFS image flow (QEMU directly):
qemu-system-x86_64 -kernel <image.ifs> -m 512 -smp 2 -nographic

# tell the bridge about the endpoint:
export QNX_TARGET_ENDPOINT=192.168.91.128:22     # sshd on the VM
```

### 2.6 Run the bridge

```sh
# 0) health check (SDP/target status + tool registry)
npm run doctor                     # = node --experimental-strip-types src/index.ts --diagnostic

# 1) list the 7 tools
npm run tools                      # = node --experimental-strip-types src/index.ts --list

# 2) run one tool from the shell (formatted output; exit 1 on tool error)
npm run dev -- --call qemu_up
npm run dev -- --call qnx_build    --args '{"projectDir":"./examples/telemetry-agent"}'
npm run dev -- --call qnx_deploy   --args '{"projectDir":"./examples/telemetry-agent"}'
npm run dev -- --call target_exec  --args '{"command":"uname -a"}'
npm run dev -- --call target_logs  --args '{"source":"slog2","filter":"telemetry","tail":50}'

# 3) start the MCP server (stdio, JSON-RPC 2.0, protocol 2025-06-18)
npm run dev                        # = node --experimental-strip-types src/index.ts

# 4) tests (25, no external deps)
npm test
```

### 2.7 Connect an MCP client (Claude Desktop example)

```json
{
  "mcpServers": {
    "qnx-mcp-bridge": {
      "command": "node",
      "args": ["--experimental-strip-types", "src/index.ts"],
      "cwd": "/path/to/qnx-mcp-bridge",
      "env": { "QNX_SDP_HOME": "/opt/qnx800", "QNX_TARGET_ENDPOINT": "192.168.91.128:22" }
    }
  }
}
```

### 2.8 Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `QNX_SDP_HOME` | *(empty → fail-closed)* | Root of SDP 8.0 (must contain `qnxsdp-env.sh`) |
| `QNX_TARGET_ARCH` | `x86_64` | `x86_64` \| `aarch64` |
| `QNX_TARGET_ENDPOINT` | `localhost:2222` | ssh endpoint of the target |
| `QNX_COMMAND_TIMEOUT_MS` | `60000` | Per-command timeout |
| `QNX_TARGET_STATE_FILE` | `<cwd>/.qnx-target.json` | Managed-target state (written by `qemu_up`) |
| `QNX_DOCS_CACHE_DIR` | *(empty)* | Optional extra docs cache (bundled index used anyway) |

---

## 3. Evidence of QNX use (concrete files, functions and outputs)

> The rules require evidence beyond “QNX 8.0 is named in the README”: identify the files,
> functions and outputs that genuinely build for/run on QNX 8.0.

### 3.1 QNX-specific files in this repo

| File | QNX role |
|---|---|
| `src/qnx/qnxClient.ts` | Sources **`$QNX_SDP_HOME/qnxsdp-env.sh`** before every toolchain call; exposes `run()` (SDP tools: `qcc`, `make`, `mkqnximage`) and `runHost()` (`ssh`, `scp`, `qemu-system-x86_64`) with execFile (no shell), timeouts, structured exit codes |
| `src/tools/build.ts` | Composes the real toolchain commands: `make -j<n> VARIANT=<debug\|release> QNX_TARGET=<x86_64…>` for buildfiles/Makefiles; `qcc -V gcc_ntox86_64 -o hello-qnx <sources>` for one-shot compiles; classifies the project (buildfile/sources) and parses exit codes |
| `src/tools/deploy.ts` | Deploys with `scp -P <port> <artifact> root@<host>:/tmp/<name>` and starts it via `ssh … chmod +x && …` — the Quickstart transfer flow |
| `src/tools/logs.ts` | Runs **`slog2info`** (QNX system log buffer, `-s` summary + `-w` follow tail), `pidin`/`ps` + `/proc/loadavg` for process/CPU status |
| `src/data/docsIndex.ts` | 16-entry verified index of official QNX SDP 8.0 doc URLs (every URL fetched HTTP 200 on 2026-12-09) powering `qnx_docs_search` |
| `examples/telemetry-agent/` | Impact scenario using **QNX-native APIs**: `slog2_register`, `slog2_get_default_buffer`, `slog2_create_buffer`, `slog2_string` (`<slog2.h>`) + a Neutrino **buildfile** (`[+a]` install section) |
| `docs/SUBMISSION_TEXTS_EN.md` | Judge-facing submission texts (EN): criteria quotes, description, evidence, test instructions |

> Note: the evidence files `TOOLS_EVIDENCE.md`, `EVIDENCIA_QNX.md` and `QNX_NATIVAS.md` referenced
> in earlier drafts of this README were never created; the equivalent content is in §2 (commands +
> sources), §3.2 (verified command table) and `docs/SUBMISSION_TEXTS_EN.md`.

### 3.2 Verified QNX commands the bridge drives (sources)

| Command | Used by | Verified in |
|---|---|---|
| `source $QNX_SDP_HOME/qnxsdp-env.sh` | `qnxClient.run()` | SDP 8.0 Quickstart, “Using the command line…” |
| `qcc -o hello hello.c` | `qnx_build` (sources path) | idem (canonical example) |
| `make -j<N>` | `qnx_build` (buildfile path) | Neutrino build system (buildfiles reference) |
| `mkqnximage --type=vmware / --run / --getip` | `qemu_up` (VM flow) | SDP 8.0 Quickstart |
| `qemu-system-x86_64 -kernel <ifs> …` | `qemu_up` (raw image flow) | QEMU is the officially supported target (“No target hardware required; QEMU works”) |
| `scp hello root@<ip>:/tmp` | `qnx_deploy` | SDP 8.0 Quickstart |
| `ssh -p <port> root@<host> <cmd>` | `target_exec`, `target_logs` | Quickstart remote SSH terminal |
| `slog2info`, `pidin` | `target_logs` | Utilities Reference (Neutrino) |

### 3.3 Expected output of each tool

See `docs/SUBMISSION_TEXTS_EN.md` (§7–8) for how each of the 7 tools is exercised
(`OK:`/`ERROR:` blocks with `Details`/`Output`/`Next step` sections) and the exact QNX
command behind each one. Sample real output captured on this host:

```
$ npm run tools
qnx-mcp-bridge — 7 tools
  qemu_up          args: image, arch, cpus, memoryMb, headless | required: —
  qnx_build        args: projectDir, target, variant, jobs | required: projectDir
  …

$ npm run dev -- --call qnx_docs_search --args '{"query":"slog2info qcc","limit":2}'
OK: 2 match(es) for "slog2info qcc" out of 16 indexed entries.
=== Output ===
  1. Using the command line to develop your program (qcc, mkqnximage, scp) (score 6)
     … https://www.qnx.com/developers/docs/8.0/com.qnx.doc.qnxsdp.quickstart/topic/your_program.html
  2. Utilities Reference (slog2info, pidin, etc.) (score 6)
     … https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.utilities/topic/about.html

$ npm run dev -- --call qnx_build --args '{"projectDir":"./demo"}'   # without SDP
ERROR: qnx_build cannot run: QNX SDP 8.0 is not configured.
=== Cause ===
  QNX_SDP_HOME is empty; the bridge refuses to fake a build result.
=== Next step ===
  Install SDP 8.0 via QNX Everywhere (…), export QNX_SDP_HOME, then retry.
(exit code 1)
```

---

## 4. Bonus targeting: “Best use of QNX-specific Technologies” ($3,500)

The bridge itself is a host tool (POSIX + Node), so the QNX-specific claim lives in **what it
builds and drives on QNX 8.0**. Marked explicitly:

| QNX-specific technology | Where | vs plain POSIX |
|---|---|---|
| **slog2 system log** (`slog2_register`, `slog2_get_default_buffer`, `slog2_create_buffer`, `slog2_string`, severity `SLOG2_INFO/NOTICE`) | `examples/telemetry-agent/main.c` ← read back by `target_logs` → `slog2info` | QNX Neutrino log buffer, not POSIX syslog |
| **Neutrino build system** (`buildfile` with `[+a]` sections and `$(CC)` install rules) | `examples/telemetry-agent/buildfile` | QNX-only buildfiles (not autotools/CMake) |
| **SDP toolchain** (`qnxsdp-env.sh` → `qcc -V gcc_ntox86_64`, `make` variants, `mkqnximage`) | `src/qnx/qnxClient.ts`, `src/tools/build.ts`, `src/tools/qemu.ts` | QNX cross-compiler wrappers, not host gcc |
| **QNX target utilities** (`slog2info`, `pidin`, Quickstart VM `mkqnximage`) | `src/tools/logs.ts` | Neutrino-only tools |
| **Resource Manager / QIO model** | *not claimed* — documented scenario only, no code in this repo | — |

→ The per-API mapping (Neutrino slog2 vs POSIX syslog) is documented inline above with
file-level pointers; the QNX-native code itself lives in `examples/telemetry-agent/main.c`
(`slog2_register`, `slog2_get_default_buffer`, `slog2_create_buffer`, `slog2_string`) and
`examples/telemetry-agent/buildfile` (Neutrino `[+a]` install section).

**Codelab bonus ($3,500):** not claimed — no codelab URL exists as of 2026-12-13, and the rules
require a live URL, so the checkbox is left unticked unless a codelab is authored before the
deadline.

---

## 5. Impact scenario (documented, specific)

**Robotics/automotive telemetry loop** — `examples/telemetry-agent/`:

A 100 Hz joint-encoder sampler (the shape of data every robotics stack generates) writes min /
mean / max windows into the **QNX slog2 buffer**, then the bridge closes the loop from the host:

```sh
qnx_build → qnx_deploy → target_exec ("uname -a") → target_logs (source=slog2, filter=telemetry)
```

This demonstrates the judges’ “host tool that supports software targeting QNX 8.0” end-to-end:
build on host → deploy to target → observe QNX-native logs back on the host. Full walkthrough in
`examples/telemetry-agent/README.md`.

---

## 6. Repository layout

```
qnx-mcp-bridge/
├── README.md                    ← this file (literal build/run + evidence)
├── LICENSE                      ← MIT (visible in repo About)
├── package.json / tsconfig.json ← zero runtime dependencies
├── .env.example                 ← placeholders only (no secrets, ever)
├── src/
│   ├── index.ts                 ← entry: MCP stdio server + --diagnostic/--list/--call CLI
│   ├── server.ts                ← registry of the 7 tools + dispatch (never throws)
│   ├── config.ts                ← env config, fail-closed helpers
│   ├── format.ts                ← formatted output + input validation (types/paths/flags)
│   ├── mcp/protocol.ts          ← JSON-RPC 2.0 MCP implementation (initialize/list/call/ping)
│   ├── qnx/qnxClient.ts         ← SDP env sourcing + subprocess layer (execFile, timeouts)
│   ├── qnx/targetState.ts       ← managed-target state file (qemu_up ↔ other tools)
│   ├── data/docsIndex.ts        ← verified QNX SDP 8.0 docs index (offline search)
│   └── tools/                   ← one file per tool: qemu · build · deploy · logs · docs
├── examples/telemetry-agent/    ← impact scenario: QNX-native slog2 telemetry agent
├── test/smoke.test.ts           ← 25 tests (registry, MCP protocol, format, state, docs)
└── docs/
    ├── REQUISITOS_VERIFICADOS.md  ← hackathon rules, verified 2026-12-09 with URLs
    ├── ARQUITECTURA.md            ← design + decisions
    ├── RIESGOS.md                 ← risks & competitor analysis
    ├── SUBMISSION_TEXTS_EN.md     ← judge-ready EN texts: criteria, description, evidence, how-to-test
    ├── GUIA_ENVIO_VIDEO.md        ← ≤3 min video script + Devpost draft (EN)
    ├── BITACORA.md                ← work log with test evidence
    ├── PLAN_DIAS.md               ← day-by-day plan to Dec 15
    └── evidence/                  ← raw text of the verified rule pages
```

---

## 7. Status & honest limits

**Done and verified on this host (2026-12-09):**
- MCP server over stdio (JSON-RPC 2.0, protocol `2025-06-18`) with `initialize`, `tools/list`,
  `tools/call`, `ping`, correct notification handling and error codes −32600/−32601/−32602.
- All 7 tools with formatted output + actionable fail-closed errors; CLI (`--diagnostic`,
  `--list`, `--call`).
- **25/25 automated tests passing** (`npm test`, log in `docs/BITACORA.md`).
- Bundled docs index with 16 verified QNX 8.0 URLs; impact example with QNX-native slog2 APIs.

**Pending (blocked on the owner’s SDP 8.0 license — QNX Everywhere form):**
- Live integration against a real QEMU target: `qemu_up`/`qnx_build`/`qnx_deploy`/`target_exec`/
  `target_logs` executions and their transcripts into `docs/evidence/` (the tool layer already
  implements them; they activate as soon as `QNX_SDP_HOME` exists).
- `npm run check` (TypeScript compilation) requires `npm install` (devDependencies) — not run
  yet by design: no massive installs on this host without explicit approval.

**Not claimed:** no fabricated QEMU output, no fake build logs. Every “expected output” in this
README is labeled as *expected from the implementation* where it has not been run on this host, and real transcripts
will replace them once the SDP is installed.

---

## 8. License & legal

- Code license: **MIT** (`LICENSE` — required visible in the repo About section).
- QNX SDP 8.0: **QNX Everywhere (QDL Non-Commercial)** — free/perpetual for non-commercial use;
  do not use the SDP on commercial/client infrastructure. https://www.qnx.com/download/feature.html?programid=51624
- Hackathon rules: https://qnx.devpost.com/rules (verified copy in `docs/evidence/`).

*Built by Jarvis (Jarvis Infraestructuras) for the hackathon entry — final submission reviewed
and approved by the owner.*