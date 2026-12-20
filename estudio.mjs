#!/usr/bin/env node
// Linha de comando do estudio. Os agentes (Claude Code e Codex) e a interface usam o mesmo nucleo.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import * as N from "./engines/nucleo.mjs";

const [cmd, ...r] = process.argv.slice(2);
const op = (k, d) => { const i = r.indexOf("--" + k); return i >= 0 ? r[i + 1] : d; };
const id = (a = ".") => (fs.existsSync(path.join(path.resolve(a), "project.json")) ? path.basename(path.resolve(a)) : a);
const git = (dir, ...a) => { const s = spawnSync("git", ["-C", dir, ...a], { encoding: "utf8" }); if (s.status) throw new Error(s.stderr.trim()); return s.stdout.trim(); };

try {
  if (cmd === "motores") for (const m of Object.values(N.motores)) { console.log(`\n${m.id} (${m.repositorio})`); m.estilos.forEach((e) => console.log(`  ${e.id.padEnd(4)} ${e.nome.padEnd(28)} ${e.modo.padEnd(7)} ${e.formatos.join(" ")}`)); }
  else if (cmd === "projetos") N.listarProjetos().forEach((p) => console.log(p.id, "·", p.titulo, "·", p.estilo));
  else if (cmd === "novo") console.log(JSON.stringify(N.criarProjeto({ motor: op("motor"), estilo: op("estilo"), formato: op("formato", "9:16"), titulo: op("titulo"), ideia: op("ideia"), voz: op("voz"), segundos: op("segundos") }), null, 1));
  else if (["voz", "som", "quadros", "desenhos", "previa", "render", "conferir"].includes(cmd)) {
    const plano = N.planejar(id(r[0]), cmd, { segundos: r[1], quadros: r[1], alta: r.includes("--alta"), refazer: cmd === "desenhos" ? r.slice(1) : [] });
    let ult = -10;
    const saida = await N.executar(plano, (e) => {
      if (e.type === "progress") { if (e.percent - ult >= 10) { ult = e.percent; console.log(e.percent + "%"); } }
      else if (e.type === "still") console.log("imagem:", e.output);
      else if (e.type === "log" && cmd === "desenhos") console.log(e.text);
      else if (e.type === "log" && cmd !== "som") console.log(e.text);
      else if (["warning", "error", "browser-error"].includes(e.type)) console.log("aviso:", e.message ?? e.text);
    }).promessa;
    console.log("pronto", saida ?? ""); if (cmd === "conferir") console.log(fs.readFileSync(saida, "utf8").slice(0, 4000));
  } else if (cmd === "atualizar") for (const m of Object.values(N.motores)) {
    // vendor/ e intocado: atualizar = avancar o clone. Nada nosso vive la dentro.
    if (git(m.vendor, "status", "--porcelain")) { console.log(`${m.repositorio}: há arquivos alterados em vendor/, não atualizei`); continue; }
    const antes = git(m.vendor, "rev-parse", "--short", "HEAD"); git(m.vendor, "fetch", "--quiet", "origin");
    // clone comum segue o ramo; vindo do GitHub como submodulo fica "solto" e segue o ramo principal do autor
    const alvo = (() => { try { return git(m.vendor, "rev-parse", "--abbrev-ref", "@{u}"); } catch { try { git(m.vendor, "rev-parse", "--verify", "--quiet", "origin/HEAD"); } catch { git(m.vendor, "remote", "set-head", "origin", "-a"); } return "origin/HEAD"; } })();
    const novos = git(m.vendor, "log", "--oneline", `HEAD..${alvo}`);
    if (!novos) { console.log(`${m.repositorio}: já está na última versão (${antes})`); continue; }
    if (!r.includes("--aplicar")) { console.log(`${m.repositorio}: ${novos.split("\n").length} novidades\n${novos}\n→ para aplicar: node estudio.mjs atualizar --aplicar`); continue; }
    git(m.vendor, "merge", "--ff-only", alvo); console.log(`${m.repositorio}: ${antes} → ${git(m.vendor, "rev-parse", "--short", "HEAD")}. Para voltar: git -C "${m.vendor}" reset --hard ${antes}`);
  } else console.log("Comandos: motores | projetos | novo --motor M --estilo E --titulo T [--formato 9:16] [--ideia ...] | voz P | som P | quadros P 1,2,3 | desenhos P [arquivo.png ...] | previa P [s] | render P [--alta] | conferir P | atualizar [--aplicar]");
} catch (e) { console.error("erro:", e.message); process.exitCode = 1; }
