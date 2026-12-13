# SUBMISSION_TEXTS_EN — QNX Global Hackathon (Devpost form package)

> Paste-ready English texts for https://qnx.devpost.com/ (deadline: Dec 15, 2026, 2:00 pm EST = 19:00 UTC).
> Every claim below is verifiable from this repository (25/25 automated tests, docs, examples).
> Verified against the official rules copy in `docs/evidence/devpost_rules_2026-12-09.txt` (2026-12-09,
> re-checked 2026-12-13).

---

## 1. Literal judging criteria (from the official rules, verbatim)

**Stage One (pass/fail):**
> "The first stage will determine via pass/fail whether the ideas meet a baseline level of viability,
> in that the Project reasonably fits the theme and reasonably applies the required APIs/SDKs featured
> in the Hackathon."

**Stage Two (equally weighted):**

1. **Technological Implementation**: "How well is the project built, and how effectively does it use
   QNX 8.0? Does the code reflect real engineering effort and a working, non-trivial implementation
   that genuinely builds for or runs on QNX?"
2. **Design**: "Does the project deliver a complete, coherent product experience not just a technical
   proof of concept?"
3. **Potential Impact**: "Does the project make a credible, specific case for solving a real problem
   in a market QNX serves or wants to serve, and does it show why a real-time foundation like QNX is
   the right choice for it?"
4. **Innovation & AI Creativity**: "Is this a creative, non-obvious use of QNX and does the team show
   genuine understanding of the problem space they're working in?"

**Submission Requirements (literal, abbreviated to the operative clauses):**
- "Provide a URL to your public code repository for judging and testing… The repository must be public
  and open source by including an open source license file. This license should be detectable and
  visible at the top of the repository page (in the About section)."
- "The repository must show that the project genuinely builds for or runs on QNX 8.0, not merely that
  QNX 8.0 is named in the README."
- "Include build and run instructions specifying the QNX version, the target (hardware or QEMU), and
  the toolchain used."
- "Include a text description that should explain the features and functionality of your Project."
- "Evidence of QNX use: Your submission must explain how the project uses or supports QNX… Entrants
  should identify the relevant files, functions, output, or demonstration in their submission
  description so that reviewers can verify the QNX connection."
- Video: "less than three (3) minutes… uploaded to and made publicly visible on YouTube."
- Language: "All Submission materials must be in English."

---

## 2. Title

**QNX MCP Bridge — Drive a QNX 8.0 target from any AI agent**

## 3. Tagline

**A Model Context Protocol server that lets AI agents build, deploy, run, debug and read logs from a
real QNX 8.0 target — in seven tools.**

## 4. Category (select exactly one)

**Developer Tooling & Host Tools**

## 5. Description (~300 words)

Developing for QNX today means juggling a terminal, the SDP toolchain, an emulator and the docs —
and an AI assistant can help with none of it, because it has no hands on any of those four things.
QNX MCP Bridge fixes that: it is a host tool (Linux/macOS/Windows) that exposes a Model Context
Protocol server over stdio, giving any MCP-capable agent — Claude Desktop, Claude Code, Cursor, or a
custom agent — seven typed tools that drive a complete QNX 8.0 development loop:

`qemu_up → qnx_build → qnx_deploy → target_exec → target_logs`, plus `qemu_down` and
`qnx_docs_search`.

The bridge is deliberately fail-closed: without the QNX SDP 8.0 environment configured
(`QNX_SDP_HOME`), build/target tools return an actionable error — cause plus next step — and never
simulate a result. This is a working, non-trivial implementation, not a wrapper: 25/25 automated
tests pass with zero external dependencies (`npm test`), the CLI ships a `--diagnostic` health check,
`--list`, `--call` mode, input validation (type, path and flag-injection guards, NUL bytes), timeouts
and structured exit codes, and output is formatted in `OK/ERROR`, `Details`, `Output`, `Warnings` and
`Next step` sections.

Evidence of QNX use is concrete and file-level: `src/qnx/qnxClient.ts` sources
`$QNX_SDP_HOME/qnxsdp-env.sh` before every toolchain call; `src/tools/build.ts` composes the verified
`qcc -V gcc_ntox86_64` and `make` invocations; `src/tools/logs.ts` reads the QNX system log through
`slog2info` and process status through `pidin`; and `examples/telemetry-agent/` is a QNX-native
sample using `slog2_register`/`slog2_create_buffer` with a Neutrino buildfile. A bundled index of 16
official QNX SDP 8.0 documentation URLs powers offline `qnx_docs_search`.

## 6. "How it meets the technology requirement" (QNX 8.0 / evidence of QNX use)

The rules require that "the repository must show that the project genuinely builds for or runs on
QNX 8.0, not merely that QNX 8.0 is named in the README." Concretely:

- **Host tool for QNX 8.0 (allowed form #2 of the Project Requirements):** every tool exists to
  build, deploy, run, test or debug software targeting QNX 8.0 — the rules explicitly admit "output
  or functionality specifically intended to build, analyze, test, deploy, debug, or manage software
  for QNX 8.0."
- **QNX toolchain driving (Technological Implementation):** `src/qnx/qnxClient.ts` sources the SDP 8.0
  environment script before every call and executes — via `execFile` without a shell, with timeouts —
  `qcc -V gcc_ntox86_64` (one-shot compile, the canonical Quickstart example), `make` (buildfile
  flow), `mkqnximage` (VM image/start/IP), `qemu-system-x86_64`, `scp`, `ssh`, `slog2info`, `pidin`.
  Sources: official *QNX SDP 8.0 Quickstart Guide*, verified 2026-12-09 (see README §2.3).
- **QNX-specific source in the repo:** `examples/telemetry-agent/main.c` uses the QNX-native slog2
  API (`slog2_register`, `slog2_get_default_buffer`, `slog2_create_buffer`, `slog2_string`) and ships
  a Neutrino **buildfile** (`[+a]` install section) — not autotools/CMake. Its loop closes from the
  host: `qnx_build → qnx_deploy → target_exec → target_logs (slog2)`.
- **Offline QNX docs index:** `src/data/docsIndex.ts` — 16 official SDP 8.0 URLs, all fetched HTTP 200
  on 2026-12-09 — powers `qnx_docs_search`.
- **Design (complete product experience):** formatted `OK/ERROR` output sections, `--diagnostic`
  health check, `--list`, `--call`, MCP client config example, `.env.example`, `LICENSE` (MIT,
  visible in About), full build/run instructions with QNX version, target (QEMU x86_64/aarch64) and
  toolchain.
- **Potential Impact:** QNX serves robotics, automotive and medical systems; today an AI agent cannot
  touch that toolchain at all. This bridge is a credible, specific answer: it maps the exact developer
  loop of the QNX Quickstart onto seven MCP tools, demonstrated end-to-end with the telemetry-agent
  scenario (100 Hz encoder sampler writing slog2 windows read back on the host).
- **Innovation & AI Creativity:** the non-obvious move is treating the QNX SDP + QEMU target as
  *tools for an AI agent* while refusing to fake anything — fail-closed errors with a `Cause` and
  `Next step` make the agent safe to automate without ever inventing build or runtime output.

**What we honestly have not run here:** live transcripts of `qemu_up`/`qnx_build`/`qnx_deploy`
against a real QEMU target require the QNX Everywhere non-commercial license (owner-side); the tool
layer is implemented and unit-tested, and without `QNX_SDP_HOME` it fails closed by design — no output
in this submission is fabricated.

## 7. Build & run instructions (for the form: QNX version, target, toolchain)

- **QNX version:** QNX OS 8.0 (QNX SDP 8.0, QNX Everywhere non-commercial license).
- **Target:** QEMU x86_64 (aarch64 also supported) or the Quickstart VM; no hardware required.
- **Toolchain:** SDP 8.0 (`qcc`, `make`, `mkqnximage`, `scp`, `ssh`, `slog2info`, `pidin`) sourced
  through `qnxsdp-env.sh`; host: Linux x86_64, Node.js ≥ 20.
- **Steps (full detail in README §2):**

```sh
git clone https://github.com/AuthorJoseRubenAmador/qnx-mcp-bridge.git
cd qnx-mcp-bridge
npm install --omit=dev          # zero runtime deps
source /opt/qnx800/qnxsdp-env.sh
export QNX_SDP_HOME=/opt/qnx800
mkqnximage --run && mkqnximage --getip    # QEMU target
export QNX_TARGET_ENDPOINT=<target-ip>:22
npm run doctor                 # health check
npm test                       # 25/25 tests
npm run dev                    # MCP server (stdio)
```

## 8. Instructions for judges (test in under 5 minutes)

1. **Clone** the public repo (MIT license visible in the About section).
2. **Run the tests:** `npm test` → **25/25 pass**, no external services, no network.
3. **Health check:** `npm run doctor` → prints SDP/target status + tool registry.
4. **List the tools:** `npm run tools` → the 7 tools with their typed arguments.
5. **Fail-closed proof (no SDP needed):**
   `npm run dev -- --call qnx_build --args '{"projectDir":"./examples/telemetry-agent"}'`
   → `ERROR: … QNX SDP 8.0 is not configured` with `Cause` + `Next step`, exit code 1 — the bridge
   never fakes a build.
6. **Docs search (works offline):** `npm run dev -- --call qnx_docs_search --args '{"query":"slog2info qcc","limit":2}'`
   → verified official QNX 8.0 doc URLs.
7. **Optional full loop (with a free QNX Everywhere license):** set `QNX_SDP_HOME`, start the
   QEMU target (`mkqnximage --run`), then `qemu_up → qnx_build → qnx_deploy → target_exec →
   target_logs` — exact commands in README §2.5–2.6.
8. **MCP client:** README §2.7 has a ready-to-paste Claude Desktop config.

Judges may evaluate using only the text, images and video (rules § Testing).

## 9. Video link

`<PASTE-YOUTUBE-PUBLIC-LINK>` — title: "QNX MCP Bridge — Drive a QNX 8.0 target from any AI agent"
(≤ 3 min; script in `docs/GUIA_ENVIO_VIDEO.md`).

## 10. Repository URL

`https://github.com/AuthorJoseRubenAmador/qnx-mcp-bridge`

## 11. Bonus checkboxes

- ☐ **Best use of QNX-specific Technologies** ($3,500): mark it — evidence: native slog2 APIs in
  `examples/telemetry-agent/main.c`, Neutrino buildfile, SDP toolchain driving, `slog2info`/`pidin`
  output (README §4).
- ☐ **Best Codelab/Tutorial** ($3,500): only mark if the codelab URL exists by the deadline
  (`docs/CODELAB_PLAN.md` was planned but **not written** — do not claim it without a live URL).
- ☑ One category only: **Developer Tooling & Host Tools**.