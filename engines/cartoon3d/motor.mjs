// Motor "cartoon3d": adapta mromidev/claude-animated-shorts ao contrato do estudio.
import fs from "node:fs";
import path from "node:path";
import { ROOT, copiar } from "../comum.mjs";

const VENDOR = path.join(ROOT, "vendor/claude-animated-shorts");
const AQUI = path.join(ROOT, "engines/cartoon3d");
const T = path.join(VENDOR, "templates");
export const estilos = [
  { id: "C3D", nome: "Curta 3D", descricao: "Bonecos 2D numa cidade 3D, com câmera de cinema e trilha própria", modo: "local", formatos: ["9:16"], guia: "SKILL.md" },
];

export const motor = {
  id: "cartoon3d", nome: "Curta 3D", repositorio: "mromidev/claude-animated-shorts", vendor: VENDOR, licenca: "MIT", estilos,
  capa: () => path.join(AQUI, "capa.jpg"),
  instrucoes: () => [path.join(VENDOR, "SKILL.md"), path.join(VENDOR, "references/STYLE_BIBLE.md")],
  criar(dir, p) {
    copiar(path.join(T, "bridge"), path.join(dir, "cena3d"));
    for (const f of fs.readdirSync(path.join(T, "audio")).filter((f) => f.endsWith(".py"))) copiar(path.join(T, "audio", f), path.join(dir, "som/audio", f));
    copiar(path.join(T, "SCRIPT_example.md"), path.join(dir, "ROTEIRO-EXEMPLO.md"));
    copiar(path.join(AQUI, "modelo/index.tsx"), path.join(dir, "index.tsx"));
    const r = JSON.parse(fs.readFileSync(path.join(AQUI, "modelo/roteiro.json"), "utf8"));
    if (p.voz) r.voice = p.voz;
    fs.writeFileSync(path.join(dir, "roteiro.json"), JSON.stringify(r, null, 1));
  },
  pastaVoz: "som/voice",
  somComando: (dir) => (fs.existsSync(path.join(dir, "som/audio/mix.py")) ? { cwd: path.join(dir, "som/audio"), args: ["mix.py"], cache: path.join(dir, "som/audio/_cache") } : null),
  comando(dir, { out, ate, quadros, alta }) {
    const args = [path.join(AQUI, "scripts/render.mjs"), "--entry", path.join(dir, "index.tsx"), "--comp", "Curta", "--out", out];
    const mix = path.join(dir, "som/audio/mix.wav");
    if (quadros) args.push("--frames", quadros.split(",").map((s) => Math.round(Number(s) * 30)).join(","), "--scale", "0.5");
    else args.push("--scale", ate ? "0.5" : alta ? "1.3333" : "1", "--concurrency", "4", ...(ate ? ["--range", `0-${Math.round(ate * 30) - 1}`] : []), ...(fs.existsSync(mix) || fs.existsSync(path.join(dir, "som/audio/mix.py")) /* o nucleo mixa antes do render */ ? ["--audio", mix] : []));
    return { cmd: process.execPath, args };
  },
  env: () => ({}),
};
