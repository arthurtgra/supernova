// Vite + recompilação do Rust ao salvar.
import { execFileSync, spawn } from "node:child_process";
import { watch } from "node:fs";

const compile = () => execFileSync(process.execPath, ["scripts/build-wasm.mjs"], { stdio: "inherit" });

compile();
const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js"], { stdio: "inherit" });
vite.on("exit", (code) => process.exit(code ?? 0));

let timer;
watch("crates", { recursive: true }, (_event, file) => {
  if (!file?.endsWith(".rs")) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      compile();
    } catch {
      console.error("Rust não compilou; mantendo a versão anterior.");
    }
  }, 150);
});
