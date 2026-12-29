// Compila o Rust para WASM e gera a cola JS em web/src/wasm.
// Com --optimize, passa o wasm-opt (produção).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";

const run = (command, args) => execFileSync(command, args, { stdio: "inherit" });

// O CLI tem que ser da mesma versão da biblioteca.
const version = readFileSync("Cargo.lock", "utf8").match(
  /name = "wasm-bindgen"\r?\nversion = "(.+?)"/,
)[1];
const cli = `.tools/bin/wasm-bindgen${process.platform === "win32" ? ".exe" : ""}`;
const installed = existsSync(cli) && execFileSync(cli, ["--version"], { encoding: "utf8" });
if (installed !== `wasm-bindgen ${version}\n`) {
  console.log(`Instalando wasm-bindgen-cli ${version} em .tools (só na primeira vez)...`);
  run("cargo", ["install", "wasm-bindgen-cli", "--version", version, "--locked", "--root", ".tools"]);
}

run("cargo", ["build", "--release", "--target", "wasm32-unknown-unknown", "-p", "supernova-wasm"]);
run(cli, [
  "target/wasm32-unknown-unknown/release/supernova_wasm.wasm",
  "--target", "web",
  "--out-dir", "web/src/wasm",
]);

const output = "web/src/wasm/supernova_wasm_bg.wasm";
if (process.argv.includes("--optimize")) {
  run(process.execPath, [
    "node_modules/binaryen/bin/wasm-opt", output, "-o", output, "-O3",
    "--enable-bulk-memory", "--enable-nontrapping-float-to-int", "--enable-sign-ext",
    "--enable-mutable-globals", "--enable-reference-types", "--enable-multivalue",
  ]);
}
console.log(`WASM: ${statSync(output).size} bytes, ${gzipSync(readFileSync(output)).length} com gzip`);
