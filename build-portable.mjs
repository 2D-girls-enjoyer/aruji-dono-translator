#!/usr/bin/env node
/**
 * Builds a PORTABLE (no installer) version of aruji-dono:
 *
 *   ./aruji-dono/
 *     aruji-dono-ui.exe
 *     core/
 *       aruji-dono-server.exe + dlls (llama, ggml, vulkan, VC++ runtime...)
 *
 * Same layout the installer produces (resources "core-dist/" -> "core/"),
 * but without NSIS: the Tauri build runs with --no-bundle and the result is
 * copied into a plain folder at the project root. Windows + Linux. Node 18.3+.
 *
 * Layout (run from the parent folder):
 *   ./aruji-dono-server/   Cargo.toml, src/
 *   ./aruji-dono-ui/       package.json, src-tauri/
 *   ./build-portable.mjs
 *
 * Usage:
 *   node build-portable.mjs                  full build
 *   node build-portable.mjs --skip-server    reuse the last server build
 *   node build-portable.mjs --skip-tauri     reuse the last Tauri build (only re-stage + copy)
 *   node build-portable.mjs --low-memory     2 jobs, thin LTO (testing only)
 *   node build-portable.mjs --out my-folder  output folder name/path (default ./aruji-dono)
 *   node build-portable.mjs --pm pnpm
 *   node build-portable.mjs -- <args>        everything after "--" goes to `tauri build`
 *
 * Windows builds are Vulkan only.
 * Future CUDA  support because dev is lazy (will need the CUDA 12.9 Toolkit).
 *
 * Environment overrides: ARUJI_SERVER_DIR, ARUJI_TAURI_DIR, VULKAN_SDK,
 * VULKAN_LOADER, CARGO_BUILD_JOBS.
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
    out: { type: "string", default: "./aruji-dono" },
    pm: { type: "string", default: "npm" },
    jobs: { type: "string" },
    "skip-server": { type: "boolean", default: false },
    "skip-tauri": { type: "boolean", default: false },
    "low-memory": { type: "boolean", default: false },
  },
});

const isWin = process.platform === "win32";
const isCI = !!process.env.CI;

const serverDir = path.resolve(opt["server-dir"] || process.env.ARUJI_SERVER_DIR || "./aruji-dono-server");
const tauriDir = path.resolve(opt["tauri-dir"] || process.env.ARUJI_TAURI_DIR || "./aruji-dono-ui");
const srcTauri = path.join(tauriDir, "src-tauri");
const stage = path.join(srcTauri, "core-dist");
const outDir = path.resolve(opt.out);
const serverExe = isWin ? "aruji-dono-server.exe" : "aruji-dono-server";

// ------------------------------------------------------------------ helpers
const step = (m) => console.log(`\n=== ${m} ===`);
const warn = (m) => console.warn(`WARNING: ${m}`);
function fail(m) {
  console.error(`\nERROR: ${m}`);
  process.exit(1);
}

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

function cargoMetadata(dir, env) {
  const r = run("cargo", ["metadata", "--no-deps", "--format-version", "1"], dir, { capture: true, env });
  return JSON.parse(r.stdout);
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
  if (hits.length > 1) console.log(`  (found ${fileName} in several places, using the newest: ${hits[0].dir})`);
  return hits[0]?.dir || null;
}

// ------------------------------------------------------- windows dependencies
function findRedist() {
  const candidates = [];
  if (process.env.VCToolsRedistDir) candidates.push(path.join(process.env.VCToolsRedistDir, "x64"));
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
      if (ver) candidates.push(path.join(root, ver, "x64"));
    }
  }
  for (const x64 of candidates) {
    if (!fs.existsSync(x64)) continue;
    const names = fs.readdirSync(x64);
    const crt = names.find((n) => /^Microsoft\.VC\d+\.CRT$/i.test(n));
    const omp = names.find((n) => /^Microsoft\.VC\d+\.OpenMP$/i.test(n));
    if (crt && omp) return { crt: path.join(x64, crt), omp: path.join(x64, omp) };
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
  const sdkHit = c.find((p) => fs.existsSync(p));
  if (sdkHit) return sdkHit;
  // Fallback: the loader installed by the GPU driver / Vulkan runtime
  const sys = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "vulkan-1.dll");
  if (fs.existsSync(sys)) {
    warn(`Vulkan SDK not found, using the system loader: ${sys}`);
    return sys;
  }
  return null;
}

// Future CUDA  support because dev is lazy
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
step("Preflight checks");
const problems = [];
const found = {};

if (!has("cargo")) problems.push("cargo not found in PATH (install Rust with rustup).");
if (!fs.existsSync(path.join(serverDir, "Cargo.toml"))) problems.push(`no Cargo.toml in ${serverDir} (use --server-dir).`);
if (!opt["skip-tauri"]) {
  if (!fs.existsSync(path.join(tauriDir, "package.json"))) problems.push(`no package.json in ${tauriDir} (use --tauri-dir).`);
  if (!has(opt.pm, ["--version"], isWin)) problems.push(`package manager "${opt.pm}" not found in PATH.`);
}

if (isWin) {
  found.redist = findRedist();
  if (!found.redist) problems.push('VC++ redistributable folders not found. Install the "MSVC v143 build tools" component.');
  // Future CUDA  support because dev is lazy
  // found.cuda = findCuda();
  // if (!found.cuda) problems.push("CUDA 12.9 Toolkit not found (install it, then open a new terminal).");
  // for (const f of missingCudaConfig()) problems.push(`${f} is missing in ${serverDir}.`);
  found.vkLoader = findVulkanLoader();
  if (!found.vkLoader) problems.push("vulkan-1.dll not found. Install the Vulkan SDK or set VULKAN_LOADER.");
} else {
  found.patchelf = has("patchelf");
  if (!found.patchelf) {
    const msg = "patchelf not found (apt install patchelf). The server will not find its .so files in core/.";
    if (isCI) problems.push(msg);
    else warn(msg);
  }
}

if (problems.length) fail("preflight failed:\n  - " + problems.join("\n  - "));
console.log("OK");

// ---------------------------------------------------------- cargo environment
const cargoEnv = { ...process.env };
// Future CUDA  support because dev is lazy
// if (isWin) cargoEnv.CUDA_PATH = found.cuda;
if (isCI) cargoEnv.CARGO_INCREMENTAL ||= "0";
if (opt["low-memory"]) {
  cargoEnv.CARGO_BUILD_JOBS ||= "2";
  cargoEnv.CARGO_PROFILE_RELEASE_LTO ||= "thin";
  cargoEnv.CARGO_PROFILE_RELEASE_CODEGEN_UNITS ||= "16";
  warn("--low-memory: thin LTO build. Don't ship this as the final release.");
}
if (opt.jobs) cargoEnv.CARGO_BUILD_JOBS = opt.jobs;

// ------------------------------------------------------------------ 1. server
if (!opt["skip-server"]) {
  step("Building server (release)");
  const args = ["build", "--release"];
  if (isCI && fs.existsSync(path.join(serverDir, "Cargo.lock"))) args.push("--locked");
  run("cargo", args, serverDir, { env: cargoEnv });
}

const serverTarget = cargoMetadata(serverDir, cargoEnv).target_directory;
const serverRelease = findReleaseDir(serverTarget, serverExe);
if (!serverRelease) {
  fail(`${serverExe} not found under ${serverTarget} (checked release/ and <triple>/release/). Build the server first (don't use --skip-server).`);
}
console.log(`Server build found in: ${serverRelease}`);

// ----------------------------------------------------------- 2. stage core-dist
// Tauri's build script validates bundle.resources, so core-dist must exist before the Tauri build.
step("Staging core-dist");
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
fs.copyFileSync(path.join(serverRelease, serverExe), path.join(stage, serverExe));

const libRe = isWin ? /\.dll$/i : /^lib.*\.so(\.\d+)*$/;
for (const name of fs.readdirSync(serverRelease)) {
  const src = path.join(serverRelease, name);
  if (libRe.test(name) && fs.statSync(src).isFile()) {
    fs.cpSync(src, path.join(stage, name), { verbatimSymlinks: true });
  }
}

let required;
if (isWin) {
  for (const d of ["vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll"]) {
    fs.copyFileSync(path.join(found.redist.crt, d), path.join(stage, d));
  }
  fs.copyFileSync(path.join(found.redist.omp, "vcomp140.dll"), path.join(stage, "vcomp140.dll"));
  fs.copyFileSync(found.vkLoader, path.join(stage, "vulkan-1.dll"));
  // Future CUDA support because dev is lazy
  // for (const d of cudaDlls) fs.copyFileSync(path.join(found.cuda, "bin", d), path.join(stage, d));
  required = [serverExe, "llama.dll", "ggml.dll", "ggml-base.dll", "ggml-cpu.dll", "ggml-vulkan.dll",
    // Future CUDA support because dev is lazy
    // "ggml-cuda.dll", ...cudaDlls,
    "vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll", "vcomp140.dll", "vulkan-1.dll"];
} else {
  if (found.patchelf) {
    for (const name of fs.readdirSync(stage)) {
      const f = path.join(stage, name);
      if ((name === serverExe || /\.so/.test(name)) && !fs.lstatSync(f).isSymbolicLink()) {
        run("patchelf", ["--set-rpath", "$ORIGIN", f]);
      }
    }
  }
  required = [serverExe, "libllama.so", "libggml.so", "libggml-base.so", "libggml-cpu.so", "libggml-vulkan.so"];
}

const missing = required.filter((f) => !fs.existsSync(path.join(stage, f)));
if (missing.length) fail(`missing in core-dist: ${missing.join(", ")}`);

// ------------------------------------------------------ 3. tauri build (no installer)
if (!opt["skip-tauri"]) {
  step("Installing frontend dependencies");
  if (isCI || !fs.existsSync(path.join(tauriDir, "node_modules"))) {
    const frozen = isCI ? ["install", "--frozen-lockfile"] : ["install"];
    const installArgs = {
      npm: [isCI && fs.existsSync(path.join(tauriDir, "package-lock.json")) ? "ci" : "install"],
      pnpm: frozen,
      yarn: frozen,
      bun: frozen,
    }[opt.pm] || ["install"];
    run(opt.pm, installArgs, tauriDir, { shell: isWin });
  } else console.log("node_modules present, skipping install.");

  step("Building Tauri app (--no-bundle)");
  const extra = tauriArgs.filter((a) => a !== "--no-bundle");
  run(opt.pm, ["run", "tauri", "build", "--", "--no-bundle", ...extra], tauriDir, {
    shell: isWin,
    env: cargoEnv,
  });
}

// ------------------------------------------------------------ 4. assemble folder
step(`Assembling ${outDir}`);
const meta = cargoMetadata(srcTauri, cargoEnv);

// The exe name is the Cargo bin name of the src-tauri package (not productName).
const srcTauriNorm = path.resolve(srcTauri).toLowerCase();
const pkg = meta.packages.find((p) => path.dirname(path.resolve(p.manifest_path)).toLowerCase() === srcTauriNorm);
const bin = pkg?.targets.find((t) => t.kind.includes("bin"))?.name;
if (!bin) fail(`could not find the binary name in ${path.join(srcTauri, "Cargo.toml")}.`);
const uiExeName = isWin ? `${bin}.exe` : bin;

const uiRelease = findReleaseDir(meta.target_directory, uiExeName);
if (!uiRelease) fail(`${uiExeName} not found under ${meta.target_directory}. Run without --skip-tauri.`);
const uiExe = path.join(uiRelease, uiExeName);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(uiExe, path.join(outDir, uiExeName));
fs.cpSync(stage, path.join(outDir, "core"), { recursive: true, verbatimSymlinks: true });

// ---------------------------------------------------------------- 5. results
(function list(dir, indent = "  ") {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      console.log(`${indent}${e.name}/`);
      list(p, indent + "  ");
    } else {
      console.log(`${indent}${e.name.padEnd(28)} ${(fs.statSync(p).size / 1048576).toFixed(2)} MB`);
    }
  }
})(outDir);

console.log(`\nDone. Portable app: ${outDir}`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `portable_dir=${outDir}\n`);