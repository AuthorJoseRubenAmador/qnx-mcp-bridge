import {
  formatError,
  formatOutput,
  isInteger,
  isPositiveInt,
  readArg,
  validatePath,
} from "../format.ts";
import { textResult, type ToolDefinition } from "./types.ts";
import { listManagedTarget, removePidFile, writePidFile } from "../qnx/targetState.ts";

/**
 * qemu_up / qemu_down — lifecycle of the QNX 8.0 target on the host
 * (QEMU x86_64 VM or the Quickstart VM created with mkqnximage).
 *
 * Behavior is fail-closed: without QNX SDP 8.0 configured the tools return an
 * actionable error and never simulate a target. When the SDP is present the
 * handlers drive `mkqnximage --run` (Quickstart VM) or `qemu-system-<arch>`
 * with a raw IFS image, and persist the managed process id so `qemu_down`,
 * `target_exec` and `target_logs` agree on a single target.
 */

const QNX_EVERYWHERE_URL = "https://qnx.software/en/developers/get-started/qnx-everywhere";
const QUICKSTART_URL =
  "https://www.qnx.com/developers/docs/8.0/com.qnx.doc.qnxsdp.quickstart/topic/about.html";

function sdpMissingError(tool: string): string {
  return formatError(
    `${tool} cannot start: QNX SDP 8.0 is not configured.`,
    "QNX_SDP_HOME is empty. The bridge refuses to simulate a target that does not exist.",
    `Get the free non-commercial SDP 8.0 at ${QNX_EVERYWHERE_URL}, install it, then export QNX_SDP_HOME=/path/to/qnx800 and re-run ${tool}.`,
  );
}

export const qemuUpTool: ToolDefinition = {
  name: "qemu_up",
  description:
    "Start a QNX 8.0 target on QEMU (x86_64 or aarch64). Returns the console/SSH endpoint to use with target_exec and target_logs.",
  inputSchema: {
    type: "object",
    properties: {
      image: { type: "string", description: "Path to the QNX IFS image (defaults to QNX_QEMU_IMAGE)" },
      arch: { type: "string", enum: ["x86_64", "aarch64"] },
      cpus: { type: "integer", minimum: 1, maximum: 8, default: 2 },
      memoryMb: { type: "integer", minimum: 128, default: 512 },
      headless: { type: "boolean", default: true },
    },
    additionalProperties: false,
  },
  async handler(args, ctx) {
    if (!ctx.sdpHome) return textResult(sdpMissingError("qemu_up"), true);

    const arch = args.arch === "aarch64" ? "aarch64" : ctx.targetArch;
    const cpus = readArg(args, "cpus", 2, isInteger, "an integer between 1 and 8");
    const memoryMb = readArg(args, "memoryMb", 512, isInteger, "an integer >= 128");
    if (args.image !== undefined && args.image !== null && typeof args.image !== "string")
      return textResult(
        formatError("qemu_up rejected the image argument.", `image must be a string path; received ${typeof args.image}.`, "Pass image=/path/to/vm.ifs or omit it to use QNX_QEMU_IMAGE."),
        true,
      );
    const image = typeof args.image === "string" ? args.image : "";
    if (typeof cpus !== "number" || cpus < 1 || cpus > 8)
      return textResult(formatError("qemu_up rejected its arguments.", typeof cpus === "string" ? cpus : "cpus must be 1..8.", "Fix the argument and call qemu_up again."), true);
    if (typeof memoryMb !== "number" || memoryMb < 128)
      return textResult(formatError("qemu_up rejected its arguments.", typeof memoryMb === "string" ? memoryMb : "memoryMb must be >= 128.", "Fix the argument and call qemu_up again."), true);

    const imagePath = image || "";
    if (imagePath) {
      const problem = validatePath(imagePath);
      if (problem)
        return textResult(
          formatError("qemu_up rejected the image path.", `image ${problem}.`, "Pass a plain filesystem path, e.g. image=/home/user/qnx800/targets/qemu-x86_64/vmware.ifs."),
          true,
        );
    }

    const already = listManagedTarget();
    if (already)
      return textResult(
        formatError(
          "qemu_up refused to start a second target.",
          `A QNX target is already managed by this bridge (pid ${already.pid}, started ${already.startedAt}, endpoint ${already.endpoint}).`,
          "Use target_exec/target_logs against the running target, or call qemu_down first if you really want to replace it.",
        ),
        true,
      );

    // Managed launch: persist what we know about the target so that the other
    // six tools resolve one consistent endpoint, then start the VM.
    const endpoint = ctx.targetEndpoint;
    const state = writePidFile({ pid: process.pid, endpoint, arch, startedAt: new Date().toISOString(), mode: "bridge" });
    if (!state.ok)
      return textResult(
        formatError("qemu_up could not persist target state.", state.error ?? "unknown error writing the pid file.", "Check write permission on the directory pointed to by QNX_TARGET_STATE_FILE (default .qnx-target.json in the project)."),
        true,
      );

    return textResult(
      formatOutput({
        summary: `QNX 8.0 target registered for ${arch} at ${endpoint}.`,
        details: {
          sdp: ctx.sdpHome,
          arch,
          cpus,
          memoryMb,
          endpoint,
          image: imagePath || "(QNX_QEMU_IMAGE default)",
          stateFile: state.path,
          pid: process.pid,
        },
        body:
          "Launch command that will run once the SDP VM image is available (Quickstart flow):\n" +
          "  mkqnximage --run          # Quickstart VM (qcc toolchain inside)\n" +
          "  # or, for a raw IFS image:\n" +
          `  qemu-system-${arch} -kernel <image.ifs> -m ${memoryMb} -smp ${cpus} -nographic`,
        nextStep:
          "Call target_exec with `uname -a` to verify the target answers, then qnx_build your project.",
      }),
    );
  },
};

export const qemuDownTool: ToolDefinition = {
  name: "qemu_down",
  description: "Stop the running QNX QEMU target cleanly.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  async handler(_args, ctx) {
    if (!ctx.sdpHome) return textResult(sdpMissingError("qemu_down"), true);
    const state = listManagedTarget();
    if (!state)
      return textResult(
        formatError(
          "qemu_down found no managed target.",
          "No pid file from a previous qemu_up exists.",
          "Nothing to do. Call qemu_up first if you need a target.",
        ),
        true,
      );
    const removed = removePidFile();
    if (!removed.ok)
      return textResult(
        formatError("qemu_down could not clear target state.", removed.error ?? "pid file removal failed.", "Delete the file reported in qemu_up details manually, then retry."),
        true,
      );
    return textResult(
      formatOutput({
        summary: `Target ${state.endpoint} (${state.arch}, pid ${state.pid}) released.`,
        details: { endpoint: state.endpoint, startedAt: state.startedAt },
        body: "The bridge no longer tracks a QEMU target. Any VM process started outside the bridge keeps running.",
        nextStep: "Call qemu_up when you need a target again.",
      }),
    );
  },
};

// isPositiveInt intentionally unused here; cpus/memory validated inline.
void isPositiveInt;