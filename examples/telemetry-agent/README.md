# telemetry-agent (impact scenario)

A robotics-style telemetry collector used as the documented impact scenario
for QNX MCP Bridge: 100 Hz joint-encoder sampling → statistics → **QNX-native
`slog2` log buffer**, read back from the host by the bridge.

## Native QNX APIs used

| API | Header | Why it is QNX-specific |
|---|---|---|
| `slog2_register`, `slog2_get_default_buffer`, `slog2_create_buffer`, `slog2_string` | `<slog2.h>` | Neutrino system log buffer (read on the host with `slog2info`, which is exactly what `target_logs source=slog2` runs) |
| `SLOG2_INFO` / `SLOG2_NOTICE` severity levels | `<slog2.h>` | slog2 severity model, not POSIX syslog |
| `buildfile` build rules (`[+a]`, `$(CC)` install sections) | — | Neutrino build system, QNX-only (QNX OS Programmer's Guide / Building Systems) |

POSIX is used only for process plumbing (`printf`, `nanosleep`).

## Build (on a host with QNX SDP 8.0)

```sh
source /opt/qnx800/qnxsdp-env.sh          # SDP 8.0 environment
qcc -o telemetry-agent main.c             # Quickstart flow (qcc verified)
```

Or through the bridge:

```sh
npm run dev -- --call qnx_build --args '{"projectDir":"./examples/telemetry-agent"}'
```

## Run end-to-end through the bridge

```sh
npm run dev -- --call qemu_up      --args '{}'
npm run dev -- --call qnx_build    --args '{"projectDir":"./examples/telemetry-agent"}'
npm run dev -- --call qnx_deploy   --args '{"projectDir":"./examples/telemetry-agent","artifact":"./examples/telemetry-agent/telemetry-agent"}'
npm run dev -- --call target_exec  --args '{"command":"uname -a"}'
npm run dev -- --call target_logs  --args '{"source":"slog2","filter":"telemetry","tail":50}'
```

Expected `target_logs` output (once running on a QNX 8.0 target):

```
telemetry-agent: starting 100 Hz joint sampling
telemetry: window=100 mean=... min=... max=...
telemetry: window=200 mean=... min=... max=...
telemetry-agent: sampling window complete
```