/**
 * Configuración de QNX MCP Bridge.
 *
 * Solo variables de entorno. JAMÁS se guardan credenciales ni la licencia QNX
 * en el repositorio (requisito de seguridad y de las reglas Devpost §4: el repo
 * debe ser público).
 */
export interface BridgeConfig {
  /** Ruta al home del SDP 8.0 (p.ej. /home/user/qnx800). Vacío = SDP no instalado. */
  sdpHome: string;
  /** Arquitectura del target QEMU: x86_64 | aarch64. */
  targetArch: "x86_64" | "aarch64";
  /** Imagen base de QNX para QEMU (ruta local aarch64/x86_64 ventura.ifs). */
  qemuImagePath: string;
  /** SSH/qconn endpoint del target (p.ej. localhost:2222). */
  targetEndpoint: string;
  /** Timeout por comando en ms. */
  commandTimeoutMs: number;
  /** Directorio cacheado de documentación QNX para qnx_docs_search. */
  docsCacheDir: string;
  /** Ruta del archivo de estado del target gestionado (json). */
  stateFile: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): BridgeConfig {
  return {
    sdpHome: env.QNX_SDP_HOME ?? "",
    targetArch: (env.QNX_TARGET_ARCH === "aarch64" ? "aarch64" : "x86_64"),
    qemuImagePath: env.QNX_QEMU_IMAGE ?? "",
    targetEndpoint: env.QNX_TARGET_ENDPOINT ?? "localhost:2222",
    commandTimeoutMs: Number(env.QNX_COMMAND_TIMEOUT_MS ?? 60_000),
    docsCacheDir: env.QNX_DOCS_CACHE_DIR ?? "",
    stateFile: env.QNX_TARGET_STATE_FILE ?? "<cwd>/.qnx-target.json",
  };
}

/** Devuelve un error claro si falta el SDP (fail-closed, nunca simula resultados). */
export function requireSdp(config: BridgeConfig): void {
  if (!config.sdpHome) {
    throw new Error(
      "QNX SDP 8.0 no configurado: defina QNX_SDP_HOME. " +
        "Obtenga la licencia gratuita en https://qnx.software/en/developers/get-started/qnx-everywhere",
    );
  }
}