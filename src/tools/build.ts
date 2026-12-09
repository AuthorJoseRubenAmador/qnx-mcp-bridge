import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  formatError,
  formatOutput,
  isInteger,
  isPositiveInt,
  readArg,
  section,
  truncate,
  validatePath,
} from "../format.ts";
import { QnxClient } from "../qnx/qnxClient.ts";
import { textResult, type ToolDefinition } from "./types.ts";

/**
 * qnx_build — compile a project with the QNX SDP 8.0 toolchain.
 *
 * Two supported build paths, both real toolchain invocations:
 *  1. Makefile / buildfile present → `make -j<n>` (qmake-generated Makefiles
 *     and classic QNX buildfiles both resolve through make).
 *  2. Sources only → one-shot `qcc -o <name> <sources>` compile.
 * Output is structured: command, exit code, duration, stdout, stderr; failures
 * carry the compiler tail and a next step. Never simulates a successful build.
 */

const SOURCE_EXT = new Set([".c", ".cpp", ".cc", ".cxx"]);

function findProjectKind(projectDir: string): "make" | "sources" | "empty" {
  const entries = readdirSync(projectDir);
  if (entries.includes("Makefile") || entries.includes("makefile") || entries.includes("buildfile"))
    return "make";
  const hasSources = entries.some((name) => hasSourceExt(name));
  return hasSources ? "sources" : "empty";
}

function hasSourceExt(name: string): boolean {
  const dot = name.lastIndexOf(".");
  return dot > 0 && SOURCE_EXT.has(name.slice(dot));
}

function listSources(projectDir: string): string[] {
  return readdirSync(projectDir)
    .filter(hasSourceExt)
    .sort();
}

export const qnxBuildTool: ToolDefinition = {
  name: "qnx_build",
  description:
    "Build a project with the QNX SDP 8.0 toolchain (qcc/qmake/make) for a given target. Returns stdout, stderr and exit code.",
  inputSchema: {
    type: "object",
    properties: {
      projectDir: { type: "string", description: "Path to the project containing Makefile/buildfile" },
      target: { type: "string", description: "QNX target variant, e.g. x86_64_20241119 (aarch64_le or x86_64)" },
      variant: { type: "string", enum: ["debug", "release"], default: "debug" },
      jobs: { type: "integer", minimum: 1, default: 4 },
    },
    required: ["projectDir"],
    additionalProperties: false,
  },
  async handler(args, ctx) {
    if (!ctx.sdpHome)
      return textResult(
        formatError(
          "qnx_build cannot run: QNX SDP 8.0 is not configured.",
          "QNX_SDP_HOME is empty; the bridge refuses to fake a build result.",
          "Install SDP 8.0 via QNX Everywhere (https://qnx.software/en/developers/get-started/qnx-everywhere), export QNX_SDP_HOME, then retry.",
        ),
        true,
      );

    const projectDirRaw = readArg(args, "projectDir", "", (v): v is string => typeof v === "string", "a path");
    if (typeof projectDirRaw !== "string")
      return textResult(formatError("qnx_build rejected projectDir.", projectDirRaw, "Pass projectDir as a string path."), true);
    const pathProblem = validatePath(projectDirRaw);
    if (pathProblem)
      return textResult(
        formatError("qnx_build rejected projectDir.", `projectDir ${pathProblem}.`, "Pass a plain filesystem path, e.g. projectDir=./projects/telemetry-agent."),
        true,
      );

    const projectDir = resolve(projectDirRaw);
    if (!existsSync(projectDir))
      return textResult(
        formatError("qnx_build: project directory not found.", `${projectDir} does not exist on the host.`, "Check the path (it is resolved relative to the bridge working directory) and retry."),
        true,
      );
    if (!statSync(projectDir).isDirectory())
      return textResult(
        formatError("qnx_build: projectDir is not a directory.", `${projectDir} is a file.`, "Point projectDir at the directory that contains your Makefile/buildfile or sources."),
        true,
      );

    const jobs = readArg(args, "jobs", 4, isPositiveInt, "a positive integer");
    if (typeof jobs !== "number" || !isInteger(jobs) || jobs < 1)
      return textResult(formatError("qnx_build rejected jobs.", typeof jobs === "string" ? jobs : "jobs must be a positive integer.", "Retry with jobs=2."), true);

    const variant = args.variant === "release" ? "release" : "debug";
    const target = typeof args.target === "string" && args.target ? args.target : ctx.targetArch;

    let kind: "make" | "sources" | "empty";
    try {
      kind = findProjectKind(projectDir);
    } catch (err: unknown) {
      return textResult(
        formatError("qnx_build could not read the project directory.", err instanceof Error ? err.message : String(err), "Check filesystem permissions on projectDir."),
        true,
      );
    }
    if (kind === "empty")
      return textResult(
        formatError(
          "qnx_build: nothing to build in this project.",
          `No Makefile/buildfile and no .c/.cpp sources in ${projectDir}.`,
          "Add a QNX buildfile (mkqnximage/qmake flow) or plain sources, or point projectDir at the right folder.",
        ),
        true,
      );

    const client = new QnxClient({ sdpHome: ctx.sdpHome, timeoutMs: ctx.commandTimeoutMs });
    if (!client.isSdpInstalled())
      return textResult(
        formatError(
          "qnx_build: QNX_SDP_HOME does not look like an SDP installation.",
          `${join(ctx.sdpHome, "qnxsdp-env.sh")} is missing.`,
          "QNX_SDP_HOME must point at the SDP 8.0 root (the folder that contains qnxsdp-env.sh).",
        ),
        true,
      );

    // Compose the exact toolchain command for both build paths.
    let command: string;
    let bin: string;
    let runArgs: string[];
    if (kind === "make") {
      bin = "make";
      runArgs = ["-j", String(jobs), `VARIANT=${variant}`, `QNX_TARGET=${target}`];
      command = `make -j${jobs} VARIANT=${variant} QNX_TARGET=${target}`;
    } else {
      const sources = listSources(projectDir);
      const qccVariant = ctx.targetArch === "aarch64" ? "gcc_ntoaarch64le" : "gcc_ntox86_64";
      bin = "qcc";
      runArgs = ["-V", qccVariant, "-o", "hello-qnx", ...sources];
      command = `qcc -o hello-qnx ${sources.join(" ")}`;
    }

    const startedAt = Date.now();
    let result;
    try {
      result = await client.run(bin, runArgs, { cwd: projectDir });
    } catch (err: unknown) {
      return textResult(
        formatError("qnx_build could not start the toolchain.", err instanceof Error ? err.message : String(err), "Verify QNX_SDP_HOME and that qnxsdp-env.sh exists, then retry."),
        true,
      );
    }
    const durationMs = Date.now() - startedAt;

    const details: Record<string, string | number | boolean> = {
      projectDir,
      kind,
      command,
      target,
      variant,
      exitCode: result.exitCode,
      durationMs,
    };

    if (result.timedOut)
      return textResult(
        [
          formatError("qnx_build timed out.", `No result after ${ctx.commandTimeoutMs} ms (QNX_COMMAND_TIMEOUT_MS).`, "Increase QNX_COMMAND_TIMEOUT_MS or reduce jobs, then retry."),
          "",
          section("Last output", truncate(result.stdout || result.stderr, 2000)),
        ].join("\n\n"),
        true,
      );

    if (result.exitCode !== 0)
      return textResult(
        [
          `ERROR: qnx_build failed (exit code ${result.exitCode}).`,
          section("Details", Object.entries(details).map(([k, v]) => `${k}: ${v}`).join("\n")),
          section("Compiler output", truncate(`${result.stdout}\n${result.stderr}`.trim(), 4000)),
          section("Next step", "Fix the first compiler error shown above and call qnx_build again; the exact command is in Details."),
        ].join("\n\n"),
        true,
      );

    return textResult(
      formatOutput({
        summary: `Build succeeded in ${durationMs} ms (exit code 0).`,
        details,
        body: truncate(result.stdout, 4000),
        warnings: result.stderr ? truncate(result.stderr, 2000) : undefined,
        nextStep:
          kind === "make"
            ? "Call qnx_deploy to copy the artifact to the QEMU target and start it."
            : "Call qnx_deploy with the produced binary, or target_exec to run it manually.",
      }),
    );
  },
};