import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, resolve } from "node:path";
import {
  formatError,
  formatOutput,
  isInteger,
  isString,
  readArg,
  section,
  truncate,
  validatePath,
  validateRemoteCommand,
} from "../format.ts";
import { QnxClient } from "../qnx/qnxClient.ts";
import { listManagedTarget } from "../qnx/targetState.ts";
import { textResult, type ToolDefinition } from "./types.ts";

/**
 * qnx_deploy / target_exec — move artifacts to the QNX target and run things
 * on it. The target endpoint comes from the state file written by qemu_up
 * (single source of truth) or the QNX_TARGET_ENDPOINT environment variable.
 *
 * Fail-closed: no SDP → error; no artifact → error; no target → error.
 * Commands are executed with execFile (no shell), so arguments are inert.
 */

const SSH_OPTIONS = ["-o", "StrictHostKeyChecking=accept-new", "-o", "BatchMode=yes"];

function resolveEndpoint(override: unknown, ctxEndpoint: string): { endpoint: string } | { error: string } {
  if (override !== undefined && override !== null) {
    if (typeof override !== "string" || !override.trim())
      return { error: `Argument "target" must be a non-empty string; received ${typeof override}.` };
    const value = override.trim();
    if (value.includes("\0") || value.includes(" "))
      return { error: 'Argument "target" must be "host:port" without spaces or NUL bytes.' };
    return { endpoint: value };
  }
  const managed = listManagedTarget();
  return { endpoint: managed?.endpoint ?? ctxEndpoint };
}

export const qnxDeployTool: ToolDefinition = {
  name: "qnx_deploy",
  description:
    "Deploy a built artifact to the running QNX target (QEMU or Raspberry Pi) and start it.",
  inputSchema: {
    type: "object",
    properties: {
      projectDir: { type: "string" },
      artifact: { type: "string", description: "Binary or package path to deploy" },
      target: { type: "string", description: "Endpoint (defaults to QNX_TARGET_ENDPOINT)" },
      autoStart: { type: "boolean", default: true },
    },
    required: ["projectDir"],
    additionalProperties: false,
  },
  async handler(args, ctx) {
    if (!ctx.sdpHome)
      return textResult(
        formatError(
          "qnx_deploy cannot run: QNX SDP 8.0 is not configured.",
          "QNX_SDP_HOME is empty; the bridge never fakes a deployment.",
          "Install SDP 8.0 via QNX Everywhere, export QNX_SDP_HOME, then retry.",
        ),
        true,
      );

    const projectDirRaw = readArg(args, "projectDir", "", isString, "a path");
    if (typeof projectDirRaw !== "string")
      return textResult(formatError("qnx_deploy rejected projectDir.", projectDirRaw, "Pass projectDir as a string path."), true);
    const projectProblem = validatePath(projectDirRaw);
    if (projectProblem)
      return textResult(
        formatError("qnx_deploy rejected projectDir.", `projectDir ${projectProblem}.`, "Pass a plain filesystem path, e.g. projectDir=./projects/telemetry-agent."),
        true,
      );
    const projectDir = resolve(projectDirRaw);

    // Artifact: explicit, or auto-discovered from the project directory.
    const artifactRaw = readArg(args, "artifact", "", isString, "a file path");
    if (typeof artifactRaw !== "string")
      return textResult(formatError("qnx_deploy rejected artifact.", artifactRaw, "Pass artifact as a string file path."), true);
    let artifact = artifactRaw ? resolve(artifactRaw) : "";
    if (artifactRaw) {
      const artifactProblem = validatePath(artifactRaw);
      if (artifactProblem)
        return textResult(formatError("qnx_deploy rejected artifact.", `artifact ${artifactProblem}.`, "Pass a plain file path, e.g. artifact=./dist/hello-qnx."), true);
    } else {
      // Convention: first executable file produced by the build in projectDir.
      artifact = autoDetectArtifact(projectDir);
      if (!artifact)
        return textResult(
          formatError(
            "qnx_deploy: no artifact specified and none detected.",
            `No built binary found in ${projectDir}.`,
            "Pass artifact=<path-to-binary>, or run qnx_build first so the bridge can detect the produced binary.",
          ),
          true,
        );
    }

    if (!existsSync(artifact) || !statSync(artifact).isFile())
      return textResult(
        formatError("qnx_deploy: artifact not found.", `${artifact} does not exist (or is not a file).`, "Run qnx_build first, then pass the produced binary path via artifact."),
        true,
      );

    const endpointResolved = resolveEndpoint(args.target, ctx.targetEndpoint);
    if ("error" in endpointResolved)
      return textResult(formatError("qnx_deploy rejected target.", endpointResolved.error, 'Use target="localhost:2222" or omit it to use the managed target.'), true);
    const endpoint = endpointResolved.endpoint;
    const [host, portRaw] = splitEndpoint(endpoint);
    const port = Number(portRaw);

    const autoStart = readArg(args, "autoStart", true, (v): v is boolean => typeof v === "boolean", "a boolean");
    if (typeof autoStart === "string")
      return textResult(formatError("qnx_deploy rejected autoStart.", autoStart, "Pass autoStart as true/false."), true);

    const client = new QnxClient({ sdpHome: ctx.sdpHome, timeoutMs: ctx.commandTimeoutMs });
    const remotePath = `/tmp/${basename(artifact)}`;

    // 1) copy with scp (execFile: no shell, arguments inert)
    const copy = await client.runHost("scp", [...SSH_OPTIONS, "-P", String(port), artifact, `root@${host}:${remotePath}`]);
    if (copy.exitCode !== 0)
      return textResult(
        [
          `ERROR: qnx_deploy could not copy the artifact to ${endpoint} (scp exit ${copy.exitCode}).`,
          section("Details", `artifact: ${artifact}\nremote: ${remotePath}\ncommand: scp ${artifact} root@${host}:${remotePath}`),
          section("Cause", truncate(copy.stderr || copy.stdout, 2000) || "no output from scp"),
          section("Next step", "Verify the target is up (qemu_up) and reachable: target_exec with `uname -a`. If SSH is disabled on the target, start sshd or use autoStart=false plus manual deployment."),
        ].join("\n\n"),
        true,
      );

    // 2) optionally start it (chmod +x && run in background, POSIX sh on target)
    let started: { exitCode: number; output: string } | null = null;
    if (autoStart) {
      const run = await client.runHost(
        "ssh",
        [...SSH_OPTIONS, "-p", String(port), `root@${host}`, `chmod +x ${remotePath} && ${remotePath} >/tmp/${basename(artifact)}.log 2>&1 & echo started:$!`],
      );
      started = { exitCode: run.exitCode, output: `${run.stdout}${run.stderr}`.trim() };
    }

    if (started && started.exitCode !== 0)
      return textResult(
        [
          `ERROR: artifact copied but failed to start on ${endpoint} (ssh exit ${started.exitCode}).`,
          section("Details", `remote: ${remotePath}`),
          section("Cause", truncate(started.output, 2000) || "no output"),
          section("Next step", `Run target_exec command="ls -l ${remotePath}" to inspect permissions, then target_exec command="${remotePath}" manually.`),
        ].join("\n\n"),
        true,
      );

    return textResult(
      formatOutput({
        summary: `Artifact deployed to ${endpoint}.`,
        details: {
          artifact,
          remote: remotePath,
          endpoint,
          autoStart,
          ...(started ? { process: started.output || "(no output)" } : {}),
        },
        body: started ? truncate(started.output, 1000) : undefined,
        nextStep: "Call target_logs source=slog2 or source=serial to see the application output.",
      }),
    );
  },
};

export const targetExecTool: ToolDefinition = {
  name: "target_exec",
  description: "Run a command on the QNX target over SSH/qconn and return its output and exit code.",
  inputSchema: {
    type: "object",
    properties: {
      command: { type: "string", description: "Command line to run on the target" },
      target: { type: "string" },
      timeoutMs: { type: "integer", minimum: 1000, maximum: 300000 },
    },
    required: ["command"],
    additionalProperties: false,
  },
  async handler(args, ctx) {
    if (!ctx.sdpHome)
      return textResult(
        formatError(
          "target_exec cannot run: QNX SDP 8.0 is not configured.",
          "QNX_SDP_HOME is empty; without an SDP there is no supported transport to the target.",
          "Install SDP 8.0 via QNX Everywhere and export QNX_SDP_HOME, then retry.",
        ),
        true,
      );

    const commandRaw = readArg(args, "command", "", isString, "a command line");
    if (typeof commandRaw !== "string")
      return textResult(formatError("target_exec rejected command.", commandRaw, "Pass command as a string, e.g. command=\"uname -a\"."), true);
    const commandProblem = validateRemoteCommand(commandRaw);
    if (commandProblem)
      return textResult(
        formatError("target_exec rejected command.", `command ${commandProblem}.`, "Pass a normal command line, e.g. command=\"uname -a\"."),
        true,
      );

    const endpointResolved = resolveEndpoint(args.target, ctx.targetEndpoint);
    if ("error" in endpointResolved)
      return textResult(formatError("target_exec rejected target.", endpointResolved.error, 'Use target="localhost:2222" or omit it to use the managed target.'), true);
    const endpoint = endpointResolved.endpoint;
    const [host, portRaw] = splitEndpoint(endpoint);
    const port = Number(portRaw);

    const timeoutRaw = readArg(args, "timeoutMs", ctx.commandTimeoutMs, isInteger, "an integer in 1000..300000");
    const timeoutMs = typeof timeoutRaw === "number" ? Math.min(Math.max(timeoutRaw, 1000), 300000) : ctx.commandTimeoutMs;

    const client = new QnxClient({ sdpHome: ctx.sdpHome, timeoutMs });
    const startedAt = Date.now();
    const run = await client.runHost("ssh", [...SSH_OPTIONS, "-p", String(port), `root@${host}`, commandRaw], { timeoutMs });
    const durationMs = Date.now() - startedAt;

    if (run.timedOut)
      return textResult(
        [
          `ERROR: target_exec timed out after ${timeoutMs} ms on ${endpoint}.`,
          section("Details", `command: ${commandRaw}`),
          section("Next step", "The target may be hung or unreachable. Check the VM console (target_logs source=serial) or increase timeoutMs (max 300000)."),
        ].join("\n\n"),
        true,
      );

    if (run.exitCode !== 0 && !run.stdout)
      return textResult(
        [
          `ERROR: command failed on ${endpoint} (ssh exit ${run.exitCode}).`,
          section("Details", `command: ${commandRaw}\ndurationMs: ${durationMs}`),
          section("Cause", truncate(run.stderr, 2000) || "no output"),
          section("Next step", "Verify the target is up and SSH is running: target_exec command=\"uname -a\"."),
        ].join("\n\n"),
        true,
      );

    return textResult(
      formatOutput({
        summary: `Command finished on ${endpoint} with exit code ${run.exitCode}.`,
        details: { command: commandRaw, endpoint, exitCode: run.exitCode, durationMs },
        body: truncate(run.stdout, 8000),
        warnings: run.stderr ? truncate(run.stderr, 2000) : undefined,
      }),
    );
  },
};

function splitEndpoint(endpoint: string): [string, string] {
  const idx = endpoint.lastIndexOf(":");
  if (idx > 0) return [endpoint.slice(0, idx), endpoint.slice(idx + 1)];
  return [endpoint, "22"];
}

function autoDetectArtifact(projectDir: string): string {
  if (!existsSync(projectDir)) return "";
  let entries: string[];
  try {
    entries = readdirSync(projectDir);
  } catch {
    return "";
  }
  for (const name of entries.sort()) {
    if (name.startsWith(".") || name.endsWith(".c") || name.endsWith(".o")) continue;
    const full = resolve(projectDir, name);
    try {
      const st = statSync(full);
      if (st.isFile() && (st.mode & 0o111)) return full;
    } catch {
      /* ignore unreadable entries */
    }
  }
  return "";
}