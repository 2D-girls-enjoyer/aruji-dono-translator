#!/usr/bin/env node
/**
 * Builds aruji-dono-server (release), stages it with its shared libraries into
 * <tauri-dir>/src-tauri/core-dist, then builds the Tauri bundle.
 * Runs the same way on a local PC and in GitHub Actions. Windows + Linux.
 * Needs Node 18.3+ (no npm dependencies).
 *
 * WebView2 (Windows): uses whatever webviewInstallMode is set in tauri.conf.json
 * (default: downloadBootstrapper, i.e. the user's OS / Evergreen runtime).
 *
 * Layout (run from the parent folder):
 *   ./aruji-dono-server/   Cargo.toml, src/
 *   ./aruji-dono-ui/       package.json, src-tauri/
 *   ./build-all.mjs
 *
 * Usage:
 *   node build-all.mjs                       full build
 *   node build-all.mjs --check               only verify the environment, build nothing
 *   node build-all.mjs --skip-server         reuse the last server build
 *   node build-all.mjs --skip-tauri          only build + stage the server
 *   node build-all.mjs --low-memory          for small machines (see below)
 *   node build-all.mjs --pm pnpm
 *   node build-all.mjs -- --bundles nsis     everything after "--" goes to `tauri build`
 *
 * Environment overrides (handy in CI):
 *   ARUJI_SERVER_DIR, ARUJI_TAURI_DIR   folders (same as --server-dir / --tauri-dir)
 *   VULKAN_SDK                          Vulkan SDK root (Windows: needs Bin\vulkan-1.dll)
 *   VULKAN_LOADER                       explicit path to vulkan-1.dll (Windows)
 *   CARGO_BUILD_JOBS                    limit parallel compile jobs
 *
 * --low-memory: 2 compile jobs, thin LTO, 16 codegen units. Uses far less RAM,
 * but the binaries are a bit slower/larger. Use it for testing, not for releases.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const { values: opt, positionals: tauriArgs } = parseArgs({
  allowPositionals: true,
  options: {
    "server-dir": { type: "string" },
    "tauri-dir": { type: "string" },
    pm: { type: "string", default: "npm" }, // npm | pnpm | yarn | bun
    jobs: { type: "string" },
    "skip-server": { type: "boolean", default: false },
    "skip-tauri": { type: "boolean", default: false },
    check: { type: "boolean", default: false },
    "low-memory": { type: "boolean", default: false },
  },
});

const isWin = process.platform === "win32";
const isCI = !!process.env.CI;
const gh = process.env.GITHUB_ACTIONS === "true";

const serverDir = path.resolve(opt["server-dir"] || process.env.ARUJI_SERVER_DIR || "./aruji-dono-server");
const tauriDir = path.resolve(opt["tauri-dir"] || process.env.ARUJI_TAURI_DIR || "./aruji-dono-ui");
const srcTauri = path.join(tauriDir, "src-tauri");
const stage = path.join(srcTauri, "core-dist");
const exeName = isWin ? "aruji-dono-server.exe" : "aruji-dono-server";

// ------------------------------------------------------------------ logging
let groupOpen = false;
function closeGroup() {
  if (gh && groupOpen) console.log("::endgroup::");
  groupOpen = false;
}
function step(m) {
  closeGroup();
  if (gh) {
    console.log(`::group::${m}`);
    groupOpen = true;
  } else console.log(`\n=== ${m} ===`);
}
function warn(m) {
  console.warn(gh ? `::warning::${m}` : `WARNING: ${m}`);
}
function fail(m) {
  closeGroup();
  console.error(gh ? `::error::${m}` : `\nERROR: ${m}`);
  process.exit(1);
}

// ------------------------------------------------------------------ helpers
function run(cmd, args, cwd, { capture = false, shell = false, allowFail = false, env } = {}) {
  const r = spawnSync(cmd, args, {
    cwd,
    shell,
    env: env || process.env,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
  });
  if (r.error) {
    if (allowFail) return null;
    fail(`could not run "${cmd}": ${r.error.message}`);
  }
  if (r.status !== 0 && !allowFail) fail(`"${cmd} ${args.join(" ")}" failed (exit ${r.status})`);
  return r;
}

const has = (cmd, args = ["--version"], shell = false) => {
  const r = spawnSync(cmd, args, { shell, stdio: "ignore" });
  return !r.error && r.status === 0;
};

const cmpVersion = (a, b) => {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
};

function targetDirOf(dir, env) {
  const r = run("cargo", ["metadata", "--no-deps", "--format-version", "1"], dir, { capture: true, env });
  return JSON.parse(r.stdout).target_directory;
}

// Cargo writes to target/release, or target/<triple>/release when a build target is set
// (.cargo/config.toml [build] target, CARGO_BUILD_TARGET, --target). Find the newest match.
function findReleaseDir(targetDir, fileName) {
  const dirs = [path.join(targetDir, "release")];
  if (fs.existsSync(targetDir)) {
    for (const e of fs.readdirSync(targetDir, { withFileTypes: true })) {
      if (e.isDirectory()) dirs.push(path.join(targetDir, e.name, "release"));
    }
  }
  const hits = dirs
    .map((d) => path.join(d, fileName))
    .filter((f) => fs.existsSync(f))
    .map((f) => ({ dir: path.dirname(f), mtime: fs.statSync(f).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  return hits[0]?.dir || null;
}

function readTauriConf() {
  try {
    return JSON.parse(fs.readFileSync(path.join(srcTauri, "tauri.conf.json"), "utf8"));
  } catch {
    return null;
  }
}

// ------------------------------------------------------- windows dependencies
function findRedist() {
  const candidates = [];
  // Set when running inside a VS developer shell / msvc-dev-cmd in CI
  if (process.env.VCToolsRedistDir) {
    candidates.push({ ver: "VCToolsRedistDir", x64: path.join(process.env.VCToolsRedistDir, "x64") });
  }
  const pf86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
  const vswhere = path.join(pf86, "Microsoft Visual Studio", "Installer", "vswhere.exe");
  if (fs.existsSync(vswhere)) {
    const r = spawnSync(
      vswhere,
      ["-latest", "-products", "*", "-requires", "Microsoft.VisualStudio.Component.VC.Tools.x86.x64",
        "-property", "installationPath"],
      { encoding: "utf8" },
    );
    const vsPath = (r.stdout || "").trim().split(/\r?\n/)[0];
    const root = vsPath && path.join(vsPath, "VC", "Redist", "MSVC");
    if (root && fs.existsSync(root)) {
      const ver = fs.readdirSync(root).filter((n) => /^14\./.test(n)).sort(cmpVersion).pop();
      if (ver) candidates.push({ ver, x64: path.join(root, ver, "x64") });
    }
  }
  for (const { ver, x64 } of candidates) {
    if (!fs.existsSync(x64)) continue;
    const names = fs.readdirSync(x64);
    const crt = names.find((n) => /^Microsoft\.VC\d+\.CRT$/i.test(n));
    const omp = names.find((n) => /^Microsoft\.VC\d+\.OpenMP$/i.test(n));
    if (crt && omp) return { ver, crt: path.join(x64, crt), omp: path.join(x64, omp) };
  }
  return null;
}

function findVulkanLoader() {
  const c = [];
  if (process.env.VULKAN_LOADER) c.push(process.env.VULKAN_LOADER);
  if (process.env.VULKAN_SDK) c.push(path.join(process.env.VULKAN_SDK, "Bin", "vulkan-1.dll"));
  const root = "C:\\VulkanSDK";
  if (fs.existsSync(root)) {
    for (const v of fs.readdirSync(root).sort(cmpVersion).reverse()) c.push(path.join(root, v, "Bin", "vulkan-1.dll"));
  }
  return c.find((p) => fs.existsSync(p)) || null;
}

// Future CUDA support because dev is lazy
// // CUDA 12.x Toolkit (build only: no NVIDIA GPU or driver needed)
// const cudaDlls = ["cudart64_12.dll", "cublas64_12.dll", "cublasLt64_12.dll"];
// function findCuda() {
//   return [process.env.CUDA_PATH_V12_9, process.env.CUDA_PATH]
//     .find((p) => p && cudaDlls.every((d) => fs.existsSync(path.join(p, "bin", d)))) || null;
// }
//
// // Without these two files the server would not start on PCs with no NVIDIA driver
// const missingCudaConfig = () =>
//   ["cuda.cmake", path.join(".cargo", "config.toml")].filter((f) => !fs.existsSync(path.join(serverDir, f)));

// ---------------------------------------------------------------- preflight
// Everything that can be checked cheaply is checked BEFORE the long compile,
// so a CI run fails in seconds instead of after twenty minutes.
function preflight() {
  step("Preflight checks");
  const problems = [];
  const found = {};

  if (!has("cargo")) problems.push("cargo not found in PATH (install Rust with rustup).");
  if (!fs.existsSync(path.join(serverDir, "Cargo.toml"))) problems.push(`no Cargo.toml in ${serverDir} (use --server-dir).`);

  if (!opt["skip-tauri"]) {
    if (!fs.existsSync(path.join(tauriDir, "package.json"))) problems.push(`no package.json in ${tauriDir} (use --tauri-dir).`);
    if (!has(opt.pm, ["--version"], isWin)) problems.push(`package manager "${opt.pm}" not found in PATH.`);
  }

  const conf = readTauriConf();
  if (!conf) warn("could not read src-tauri/tauri.conf.json, skipping config checks.");

  if (isWin) {
    found.redist = findRedist();
    if (!found.redist) {
      problems.push('VC++ redistributable folders not found. Install the "MSVC v143 build tools" component (or run inside a VS developer shell).');
    } else console.log(`VC++ redist: ${found.redist.ver}`);

    // Future CUDA support because dev is lazy
    // found.cuda = findCuda();
    // if (!found.cuda) problems.push("CUDA 12.9 Toolkit not found (install it, then open a new terminal).");
    // for (const f of missingCudaConfig()) problems.push(`${f} is missing in ${serverDir}.`);
    found.vkLoader = findVulkanLoader();
    if (!found.vkLoader) {
      problems.push("vulkan-1.dll not found. Install the Vulkan SDK (sets VULKAN_SDK) or set VULKAN_LOADER to the dll's path.");
    } else console.log(`Vulkan loader: ${found.vkLoader}`);

    // Only the fixedRuntime mode needs a local folder; every other mode is resolved by the installer.
    if (conf && !opt["skip-tauri"]) {
      const mode = conf.bundle?.windows?.webviewInstallMode;
      if (mode?.type === "fixedRuntime") {
        const p = path.resolve(srcTauri, mode.path || "");
        if (!mode.path || !fs.existsSync(path.join(p, "msedgewebview2.exe"))) {
          problems.push(`fixed WebView2 runtime not found in ${p} (msedgewebview2.exe missing).`);
        }
      }
    }
  } else {
    found.patchelf = has("patchelf");
    if (!found.patchelf) {
      const msg = "patchelf not found (apt install patchelf). The server will not find its .so files in core/.";
      if (isCI) problems.push(msg);
      else warn(msg);
    }
  }

  if (conf && !opt["skip-tauri"] && !JSON.stringify(conf.bundle?.resources ?? "").includes("core-dist")) {
    warn('tauri.conf.json bundle.resources does not map "core-dist/" to "core/": the server will not be in the installer.');
  }

  if (problems.length) fail("preflight failed:\n  - " + problems.join("\n  - "));
  console.log(`OK (${isCI ? "CI" : "local"} mode, ${process.platform})`);
  return found;
}

const env = preflight();
if (opt.check) {
  closeGroup();
  console.log("\n--check: environment is ready, nothing was built.");
  process.exit(0);
}

// ---------------------------------------------------------- cargo environment
const cargoEnv = { ...process.env };
// Future CUDA support because dev is lazy
// if (isWin) cargoEnv.CUDA_PATH = env.cuda;
if (isCI) cargoEnv.CARGO_INCREMENTAL ||= "0"; // smaller target dir, no use for incremental in CI
if (opt["low-memory"]) {
  cargoEnv.CARGO_BUILD_JOBS ||= "2";
  cargoEnv.CARGO_PROFILE_RELEASE_LTO ||= "thin";
  cargoEnv.CARGO_PROFILE_RELEASE_CODEGEN_UNITS ||= "16";
  warn("--low-memory: binaries are built with thin LTO. Don't ship these as the final release.");
}
if (opt.jobs) cargoEnv.CARGO_BUILD_JOBS = opt.jobs;

// ------------------------------------------------------------------ 1. server
if (!opt["skip-server"]) {
  step("Building server (release)");
  const args = ["build", "--release"];
  if (isCI && fs.existsSync(path.join(serverDir, "Cargo.lock"))) args.push("--locked");
  run("cargo", args, serverDir, { env: cargoEnv });
}

const serverTarget = targetDirOf(serverDir, cargoEnv);
const releaseDir = findReleaseDir(serverTarget, exeName);
if (!releaseDir) {
  fail(`${exeName} not found under ${serverTarget}. Build the server first (don't use --skip-server).`);
}

// ----------------------------------------------------------- 2. stage core-dist
step("Staging core-dist");
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });

fs.copyFileSync(path.join(releaseDir, exeName), path.join(stage, exeName));

const libRe = isWin ? /\.dll$/i : /^lib.*\.so(\.\d+)*$/;
for (const name of fs.readdirSync(releaseDir)) {
  const src = path.join(releaseDir, name);
  if (libRe.test(name) && fs.statSync(src).isFile()) {
    fs.cpSync(src, path.join(stage, name), { verbatimSymlinks: true });
  }
}

let required;
if (isWin) {
  for (const d of ["vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll"]) {
    fs.copyFileSync(path.join(env.redist.crt, d), path.join(stage, d));
  }
  fs.copyFileSync(path.join(env.redist.omp, "vcomp140.dll"), path.join(stage, "vcomp140.dll"));
  // ggml-vulkan.dll imports the loader; without it nothing loads on PCs with no GPU driver
  fs.copyFileSync(env.vkLoader, path.join(stage, "vulkan-1.dll"));
  // Future CUDA  support because dev is lazy
  // for (const d of cudaDlls) fs.copyFileSync(path.join(env.cuda, "bin", d), path.join(stage, d));

  required = [exeName, "llama.dll", "ggml.dll", "ggml-base.dll", "ggml-cpu.dll", "ggml-vulkan.dll",
    // Future CUDA support because dev is lazy
    // "ggml-cuda.dll", ...cudaDlls,
    "vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll", "vcomp140.dll", "vulkan-1.dll"];
} else {
  if (env.patchelf) {
    for (const name of fs.readdirSync(stage)) {
      const f = path.join(stage, name);
      if ((name === exeName || /\.so/.test(name)) && !fs.lstatSync(f).isSymbolicLink()) {
        run("patchelf", ["--set-rpath", "$ORIGIN", f]);
      }
    }
  }
  required = [exeName, "libllama.so", "libggml.so", "libggml-base.so", "libggml-cpu.so", "libggml-vulkan.so"];

  // System libs (libvulkan, libgomp, ...) are expected to come from the OS
  const ldd = run("ldd", [path.join(stage, exeName)], undefined, { capture: true, allowFail: true });
  if (ldd?.stdout) {
    const unresolved = ldd.stdout.split("\n").filter((l) => l.includes("not found") && !/libvulkan/.test(l));
    if (unresolved.length) warn("unresolved libraries (ship them or fix the rpath):\n" + unresolved.join("\n"));
  }
}

const missing = required.filter((f) => !fs.existsSync(path.join(stage, f)));
if (missing.length) fail(`missing in core-dist: ${missing.join(", ")}`);

for (const name of fs.readdirSync(stage).sort()) {
  const mb = (fs.statSync(path.join(stage, name)).size / 1048576).toFixed(2);
  console.log(`  ${name.padEnd(28)} ${mb} MB`);
}

// ------------------------------------------------------------- 3. tauri build
if (opt["skip-tauri"]) {
  closeGroup();
  console.log("\nDone (Tauri build skipped).");
  process.exit(0);
}

step("Installing frontend dependencies");
const lock = (f) => fs.existsSync(path.join(tauriDir, f));
if (isCI || !fs.existsSync(path.join(tauriDir, "node_modules"))) {
  const installArgs = {
    npm: [isCI && lock("package-lock.json") ? "ci" : "install"],
    pnpm: isCI ? ["install", "--frozen-lockfile"] : ["install"],
    yarn: isCI ? ["install", "--frozen-lockfile"] : ["install"],
    bun: isCI ? ["install", "--frozen-lockfile"] : ["install"],
  }[opt.pm] || ["install"];
  run(opt.pm, installArgs, tauriDir, { shell: isWin });
} else console.log("node_modules present, skipping install.");

step("Building Tauri bundle");
run(opt.pm, ["run", "tauri", "build", ...(tauriArgs.length ? ["--", ...tauriArgs] : [])], tauriDir, {
  shell: isWin,
  env: cargoEnv,
});

// ---------------------------------------------------------------- 4. results
step("Result");
const bundleDir = path.join(targetDirOf(srcTauri, cargoEnv), "release", "bundle");
const exts = isWin ? [".exe", ".msi"] : [".AppImage", ".deb", ".rpm"];
const artifacts = [];
(function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (exts.some((x) => e.name.endsWith(x))) artifacts.push(p);
  }
})(bundleDir);

if (!artifacts.length) fail(`build finished but no installer was found under ${bundleDir}`);

if (isWin) {
  for (let i = 0; i < artifacts.length; i++) {
    const p = artifacts[i];
    if (/-setup\.exe$/i.test(p) && !/-win-setup\.exe$/i.test(p)) {
      const renamed = p.replace(/-setup\.exe$/i, "-win-setup.exe");
      fs.renameSync(p, renamed);
      artifacts[i] = renamed;
    }
  }
}

for (const p of artifacts) console.log(`  ${p}  (${(fs.statSync(p).size / 1048576).toFixed(1)} MB)`);

if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `bundle_dir=${bundleDir}\ninstaller=${artifacts[0]}\n`);
}
closeGroup();