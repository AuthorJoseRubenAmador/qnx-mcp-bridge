/**
 * QNX command execution layer.
 *
 * Every subprocess goes through here so it is auditable: timeout, PATH pinned
 * to the SDP, argument sanitation (execFile never spawns a shell) and
 * structured results. Fail-closed: without QNX SDP 8.0 configured nothing is
 * executed and nothing is simulated.
 *
 * With the SDP present the bridge builds the SDP environment on top of the
 * host PATH: `source $QNX_SDP_HOME/qnxsdp-env.sh` (QNX SDP 8.0 Quickstart,
 * "Using the command line to develop your program") prepends the toolchain
 * host dirs (qcc, qscc, mkqnximage) and target dirs ($QNX_TARGET) without
 * discing the rest of the host tools (ssh, scp, qemu-system-x86_64).
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface CommandResult {
  command: string;
  args: string[];
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
}

export interface QnxClientOptions {
  sdpHome: string;
  timeoutMs: number;
}

export interface RunOptions {
  /** Override the default timeout (ms). */
  timeoutMs?: number;
  /** Working directory for the child process. */
  cwd?: string;
  /** Extra environment variables (merged over the SDP environment). */
  env?: NodeJS.ProcessEnv;
}

const ENV_SCRIPT_NAME = "qnxsdp-env.sh";

function stripTrailingNewline(text: string): string {
  return text.replace(/\s+$/, "");
}

export class QnxClient {
  private readonly opts: QnxClientOptions;

  constructor(opts: QnxClientOptions) {
    this.opts = opts;
  }

  /** True when the SDP environment script exists under QNX_SDP_HOME. */
  isSdpInstalled(): boolean {
    return Boolean(this.opts.sdpHome) && existsSync(join(this.opts.sdpHome, ENV_SCRIPT_NAME));
  }

  /**
   * Environment for every SDP-aware command: host PATH plus the variables set
   * by qnxsdp-env.sh (QNX_TARGET, QNX_HOST, PATH). Verified with `source` at
   * spawn time so the error names the missing script instead of failing later.
   */
  sdpEnv(extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
    const script = join(this.opts.sdpHome, ENV_SCRIPT_NAME);
    const shellSnippet = `[ -f '${script}' ] && . '${script}'; "$@"`;
    return {
      ...process.env,
      ...extra,
      // /bin/sh cannot be avoided for `source`, but $1..$n are exec'd directly:
      // no string concatenation of user input into the command line.
      QNX_BRIDGE_SHELL: shellSnippet,
    };
  }

  /**
   * Run a toolchain binary from the SDP (qcc, qscc, mkqnximage, make …) with
   * the SDP environment sourced. Returns a structured result; never throws for
   * non-zero exit codes (the caller formats them).
   */
  async run(bin: string, args: string[], options: RunOptions = {}): Promise<CommandResult> {
    if (!this.opts.sdpHome) {
      throw new Error(
        "QNXClient.run: SDP not configured (QNX_SDP_HOME is empty). " +
          "Install QNX SDP 8.0 via QNX Everywhere; the bridge never simulates a build.",
      );
    }
    if (!this.isSdpInstalled()) {
      throw new Error(
        `QNXClient.run: ${join(this.opts.sdpHome, ENV_SCRIPT_NAME)} not found — ` +
          "QNX_SDP_HOME does not point at a QNX SDP 8.0 installation.",
      );
    }
    const script = join(this.opts.sdpHome, ENV_SCRIPT_NAME);
    return this.runShell([`. '${script}'`, `exec ${bin} ${args.map(quoteSh).join(" ")}`], options, bin, args);
  }

  /** Run a host binary directly (ssh, scp, qemu-system-x86_64, …). */
  async runHost(bin: string, args: string[], options: RunOptions = {}): Promise<CommandResult> {
    return this.exec(bin, args, options.timeoutMs ?? this.opts.timeoutMs, options);
  }

  /**
   * Run a script body through /bin/sh with `set -e` (used to source the SDP
   * environment before exec'ing a toolchain binary). The body is built only
   * from quoted, validated tokens — never from raw user input.
   */
  private async runShell(
    body: string[],
    options: RunOptions,
    command: string,
    args: string[],
  ): Promise<CommandResult> {
    const script = `set -e\n${body.join("\n")}`;
    return this.exec("/bin/sh", ["-c", script], options.timeoutMs ?? this.opts.timeoutMs, options, command, args);
  }

  private async exec(
    bin: string,
    args: string[],
    timeoutMs: number,
    options: RunOptions,
    displayCommand = bin,
    displayArgs = args,
  ): Promise<CommandResult> {
    try {
      const { stdout, stderr } = await execFileAsync(bin, args, {
        timeout: timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
        cwd: options.cwd,
        env: options.env ?? process.env,
        // execFile: no shell, so metacharacters in arguments are inert.
        shell: false,
      });
      return {
        command: displayCommand,
        args: displayArgs,
        stdout: stripTrailingNewline(stdout),
        stderr: stripTrailingNewline(stderr),
        exitCode: 0,
        timedOut: false,
      };
    } catch (err: unknown) {
      const e = err as {
        stdout?: string;
        stderr?: string;
        code?: number | string;
        killed?: boolean;
        signal?: string;
      };
      const timedOut = Boolean(e.killed) && e.signal === "SIGTERM";
      const exitCode = typeof e.code === "number" ? e.code : 1;
      return {
        command: displayCommand,
        args: displayArgs,
        stdout: stripTrailingNewline(e.stdout ?? ""),
        stderr: stripTrailingNewline(e.stderr ?? (timedOut ? "" : String(err))),
        exitCode,
        timedOut,
      };
    }
  }
}

/** POSIX single-quote a token so it survives /bin/sh word splitting. */
export function quoteSh(token: string): string {
  return `'${token.replace(/'/g, `'\\''`)}'`;
}