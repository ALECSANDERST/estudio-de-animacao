import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const PROJETOS = path.join(ROOT, "projects");
const WIN = process.platform === "win32";
export const PY = path.join(ROOT, ".venv", WIN ? "Scripts/python3.exe" : "bin/python3");
export const copiar = (de, para) => { fs.mkdirSync(path.dirname(para), { recursive: true }); fs.cpSync(de, para, { recursive: true, filter: (f) => !/__pycache__|node_modules/.test(f) }); };
/** PATH com as ferramentas do estudio na frente: os scripts originais chamam `python3` e `sleep`, e a area restrita do Codex
 *  nao enxerga programas instalados na pasta do usuario (por isso .python, .venv e .bin ficam aqui dentro) */
export const ambiente = (extra = {}) => {
  const env = { ...process.env, ...extra, PYTHONUTF8: "1", PYTHONDONTWRITEBYTECODE: "1" };
  const chave = Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH";
  env[chave] = [path.dirname(PY), path.join(ROOT, ".bin"), env[chave], ...(WIN ? ["C:\\Program Files\\Git\\usr\\bin"] : [])].join(path.delimiter);
  return env;
};
