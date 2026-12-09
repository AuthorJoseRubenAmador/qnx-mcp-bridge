/**
 * Curated local index of official QNX SDP 8.0 documentation.
 *
 * Every URL was fetched and verified on 2026-12-09 against
 * https://www.qnx.com/developers/docs/8.0/ (HTTP 200). The index is bundled
 * so qnx_docs_search works offline; snippets are extracted from the official
 * pages. Re-verify with docs/TOOLS_EVIDENCE.md when bumping the SDP version.
 */

export interface DocEntry {
  title: string;
  /** Space-separated keywords used for ranking. */
  keywords: string;
  /** One-line passage extracted from the official page. */
  snippet: string;
  /** Canonical URL on qnx.com. */
  url: string;
}

const BASE = "https://www.qnx.com/developers/docs/8.0";

export const QNX_DOCS_INDEX: readonly DocEntry[] = [
  {
    title: "QNX SDP 8.0 Quickstart Guide",
    keywords: "quickstart install getting started sdp 8.0 setup environment",
    snippet:
      "QNX SDP is a cross-compiling and debugging environment, including an IDE and command-line tools, for building binary images and programs for target boards running QNX OS 8.0.",
    url: `${BASE}/com.qnx.doc.qnxsdp.quickstart/topic/about.html`,
  },
  {
    title: "Installation — set up the development host",
    keywords: "install installation host license licensing qnx everywhere prerequisites windows linux",
    snippet:
      "Install a QNX system on a Linux or Windows development host: the host runs the QNX Tool Suite; the target runs QNX OS. SDP is not supported on ARM hosts or macOS.",
    url: `${BASE}/com.qnx.doc.qnxsdp.quickstart/topic/install_host.html`,
  },
  {
    title: "Using the command line to develop your program (qcc, mkqnximage, scp)",
    keywords: "qcc compile qnxsdp-env.sh mkqnximage qemu vm scp hello command line build run toolchain",
    snippet:
      "source base_directory/qnxsdp-env.sh → mkdir hello-qnx → qcc -o hello hello.c → scp hello root@<target-ip>:/tmp → ./hello prints 'Hello QNX!'. VM flow: mkqnximage --type=vmware, mkqnximage --run, mkqnximage --getip.",
    url: `${BASE}/com.qnx.doc.qnxsdp.quickstart/topic/your_program.html`,
  },
  {
    title: "Using the QNX Toolkit to develop your program (VS Code)",
    keywords: "qnx toolkit vscode ide target navigator remote file system projects",
    snippet:
      "On Linux and Windows you can use the QNX Momentics IDE or QNX Toolkit for VS Code: create a QNX target or virtual machine target, perform remote file system operations, and develop QNX projects.",
    url: `${BASE}/com.qnx.doc.qnxsdp.quickstart/topic/starting.html`,
  },
  {
    title: "Building Systems and Images (Neutrino build system)",
    keywords: "build buildfile make qmake compiler linker image mkifs mkqnximage variants",
    snippet:
      "The Neutrino build system covers buildfiles, BSPs, IPL, startup library and OS images — the reference for compiling projects and assembling bootable QNX images.",
    url: `${BASE}/com.qnx.doc.neutrino.building/topic/about.html`,
  },
  {
    title: "Buildfiles reference",
    keywords: "buildfile makefile qcc mkifs section commands recursive make [xd] defs",
    snippet:
      "Buildfiles are make-style files that drive the Neutrino build system: sections ([+a], [x], [d]), recursive-make rules and install directives for producing images and programs.",
    url: `${BASE}/com.qnx.doc.neutrino.building/topic/buildfiles/buildfile.html`,
  },
  {
    title: "QNX OS Programmer's Guide",
    keywords: "programming processes threads posix signals memory timers multithreading book",
    snippet:
      "Core programming reference: processes, threads, POSIX signals, memory management, scheduling and timing on QNX OS 8.0.",
    url: `${BASE}/com.qnx.doc.neutrino.prog/topic/about.html`,
  },
  {
    title: "Developing and Debugging Programs (compiler options)",
    keywords: "qcc compiler options debugging gdb dprintf shared libraries lib prefix",
    snippet:
      "Describes compiling and debugging with the QNX toolchain, including qcc option handling (library selection by passing the name with the lib prefix and no extension).",
    url: `${BASE}/com.qnx.doc.neutrino.prog/topic/devel.html`,
  },
  {
    title: "Resource Managers (Neutrino architecture)",
    keywords: "resource manager resmgr message passing io devctl filesystem drivers architecture microkernel",
    snippet:
      "Resource managers are the QNX way to implement device drivers and filesystems: servers receiving message-based I/O requests from clients over the microkernel.",
    url: `${BASE}/com.qnx.doc.neutrino.resmgr/topic/about.html`,
  },
  {
    title: "System Architecture",
    keywords: "architecture microkernel message passing procnto qconn node overview",
    snippet:
      "The System Architecture guide accompanies QNX OS: microkernel, message passing, resource managers, high availability and networking overview.",
    url: `${BASE}/com.qnx.doc.neutrino.sys_arch/topic/about.html`,
  },
  {
    title: "Utilities Reference (slog2info, pidin, etc.)",
    keywords: "slog2info slog2 pidin ps utilities reference tracing debug log buffer",
    snippet:
      "Reference for command-line utilities on the target, including slog2info (read the slog2 log buffer) and pidin (list processes) used by target_logs.",
    url: `${BASE}/com.qnx.doc.neutrino.utilities/topic/about.html`,
  },
  {
    title: "Utilities & Libraries — documentation set",
    keywords: "libraries libc apis utilities reference set",
    snippet:
      "The Utilities & Libraries documentation set collects references for standard libraries and system utilities shipped with QNX OS 8.0.",
    url: `${BASE}/com.qnx.doc.qnxsdp.nav/topic/references.html`,
  },
  {
    title: "Migrating to QNX OS 8.0",
    keywords: "migration migrating 8.0 upgrade deprecated changes from 7.1",
    snippet:
      "Migration notes describing what changed between QNX OS releases when moving an existing codebase to 8.0.",
    url: `${BASE}/com.qnx.doc.qnxsdp.migration/topic/about.html`,
  },
  {
    title: "GPIO Framework",
    keywords: "gpio framework hardware i2c sensor drivers boards raspberry pi",
    snippet:
      "The GPIO framework provides a standard interface for GPIO-style hardware access on QNX 8.0 targets (used by the official Raspberry Pi samples).",
    url: `${BASE}/com.qnx.doc.gpio_framework/topic/overview.html`,
  },
  {
    title: "SPI Framework",
    keywords: "spi framework hardware bus drivers peripherals",
    snippet:
      "The SPI framework standardizes serial-peripheral-bus access for QNX 8.0 targets alongside the GPIO framework.",
    url: `${BASE}/com.qnx.doc.neutrino.spi_framework/topic/about.html`,
  },
  {
    title: "QNX Security Guide",
    keywords: "security secpol acl capabilities production secured target lockdown",
    snippet:
      "Guidance for system integrators and developers building secure resource managers and locked-down QNX targets.",
    url: `${BASE}/com.qnx.doc.security.system/topic/manual/about.html`,
  },
] as const;